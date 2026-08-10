export async function getOrCreateFolder(
  accessToken: string,
  folderName: string,
  parentId?: string
): Promise<string> {
  const escapedName = folderName.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  let query = `name='${escapedName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  if (parentId) {
    query += ` and '${parentId}' in parents`;
  } else {
    query += ` and 'root' in parents`;
  }
  const searchUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}`;
  
  const searchRes = await fetch(searchUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  
  if (!searchRes.ok) {
    let errorDetail = "";
    try {
      errorDetail = await searchRes.text();
    } catch (_) {}
    if (searchRes.status === 401 || searchRes.status === 403 || errorDetail.includes("invalid_grant") || errorDetail.includes("insufficientPermissions") || errorDetail.includes("SCOPE_INSUFFICIENT")) {
      console.warn("Google Drive folder search restricted or scope ungranted. Status:", searchRes.status);
      throw new Error("DRIVE_AUTH_EXPIRED: Quyền Google Drive bị hạn chế hoặc hết hạn. Vui lòng cấp lại quyền kết nối Google Drive.");
    }
    console.warn("Google Drive folder search failed. Status:", searchRes.status, "Details:", errorDetail);
    throw new Error(`Failed to search for folder in Google Drive (Status: ${searchRes.status}). Details: ${errorDetail}`);
  }
  
  const searchData = await searchRes.json();
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id;
  }
  
  // Create folder
  const folderMetadata: { name: string; mimeType: string; parents?: string[] } = {
    name: folderName,
    mimeType: "application/vnd.google-apps.folder",
  };
  
  if (parentId) {
    folderMetadata.parents = [parentId];
  }

  const createRes = await fetch("https://www.googleapis.com/drive/v3/files", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(folderMetadata),
  });
  
  if (!createRes.ok) {
    let errorDetail = "";
    try {
      errorDetail = await createRes.text();
    } catch (_) {}
    if (createRes.status === 401 || createRes.status === 403 || errorDetail.includes("invalid_grant") || errorDetail.includes("insufficientPermissions") || errorDetail.includes("SCOPE_INSUFFICIENT")) {
      console.warn("Google Drive folder creation restricted or scope ungranted. Status:", createRes.status);
      throw new Error("DRIVE_AUTH_EXPIRED: Quyền Google Drive bị hạn chế hoặc hết hạn. Vui lòng cấp lại quyền kết nối Google Drive.");
    }
    console.warn("Google Drive folder creation failed. Status:", createRes.status, "Details:", errorDetail);
    throw new Error(`Failed to create folder in Google Drive (Status: ${createRes.status}). Details: ${errorDetail}`);
  }
  
  const createData = await createRes.json();
  return createData.id;
}

export async function uploadPdfToDrive(
  accessToken: string,
  pdfBlob: Blob,
  fileName: string,
  className?: string,
  studentName?: string,
  academicYear?: string,
  lang = "en"
): Promise<{ fileId: string; webViewLink: string }> {
  // Step A: Get or create root folder "F-WRITE"
  const rootFolderName = "F-WRITE";
  const rootFolderId = await getOrCreateFolder(accessToken, rootFolderName);
  
  // Step B: Get or create School Year folder inside root (e.g., "2026-2027")
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1; // 1-12
  const computedYear = academicYear?.trim() || (currentMonth >= 8 ? `${currentYear}-${currentYear + 1}` : `${currentYear - 1}-${currentYear}`);
  const yearFolderId = await getOrCreateFolder(accessToken, computedYear, rootFolderId);

  // Step C: Get or create Grade folder inside School Year folder (e.g. "Khối 10" or "Grade 10")
  let gradeFolderName = lang === "vi" ? "Khối học" : "Grade Level";
  if (className?.trim()) {
    const match = className.trim().match(/(\d+)/);
    if (match) {
      gradeFolderName = lang === "vi" ? `Khối ${match[1]}` : `Grade ${match[1]}`;
    }
  }
  const gradeFolderId = await getOrCreateFolder(accessToken, gradeFolderName, yearFolderId);

  // Step D: Get or create Class folder inside Grade folder (e.g., "10A1")
  const targetClass = className?.trim() || (lang === "vi" ? "Lớp chưa phân loại" : "Unassigned Class");
  const classFolderId = await getOrCreateFolder(accessToken, targetClass, gradeFolderId);

  // Step E: Get or create Student folder inside Class folder (e.g., "Nguyen Van An")
  const targetStudent = studentName?.trim() || (lang === "vi" ? "Học sinh" : "Student");
  const studentFolderId = await getOrCreateFolder(accessToken, targetStudent, classFolderId);

  // Step F: Get or create Assessment Reports subfolder inside Student folder
  const reportsFolderName = lang === "vi" ? "Báo cáo đánh giá" : "Assessment Reports";
  const parentFolderId = await getOrCreateFolder(accessToken, reportsFolderName, studentFolderId);
  
  // Step 1: Create metadata with parent folder
  const metaRes = await fetch("https://www.googleapis.com/drive/v3/files", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: fileName,
      mimeType: "application/pdf",
      parents: [parentFolderId],
    }),
  });
  
  if (!metaRes.ok) {
    const errText = await metaRes.text();
    if (metaRes.status === 401 || metaRes.status === 403 || errText.includes("invalid_grant") || errText.includes("insufficientPermissions") || errText.includes("SCOPE_INSUFFICIENT")) {
      console.warn("Meta create restricted or scope ungranted. Status:", metaRes.status);
      throw new Error("DRIVE_AUTH_EXPIRED: Quyền Google Drive bị hạn chế hoặc hết hạn. Vui lòng cấp lại quyền kết nối Google Drive.");
    }
    console.warn("Meta create error:", errText);
    throw new Error("Failed to create PDF file metadata in Google Drive");
  }
  
  const fileMeta = await metaRes.json();
  const fileId = fileMeta.id;
  
  // Step 2: Upload media content
  const uploadRes = await fetch(
    `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/pdf",
      },
      body: pdfBlob,
    }
  );
  
  if (!uploadRes.ok) {
    const errText = await uploadRes.text();
    if (uploadRes.status === 401 || uploadRes.status === 403 || errText.includes("invalid_grant") || errText.includes("insufficientPermissions") || errText.includes("SCOPE_INSUFFICIENT")) {
      console.warn("Media upload restricted or scope ungranted. Status:", uploadRes.status);
      throw new Error("DRIVE_AUTH_EXPIRED: Quyền Google Drive bị hạn chế hoặc hết hạn. Vui lòng cấp lại quyền kết nối Google Drive.");
    }
    console.warn("Media upload error:", errText);
    throw new Error("Failed to upload PDF file content to Google Drive");
  }
  
  // Step 3: Get webViewLink for the file
  const getFileRes = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?fields=webViewLink`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  
  let webViewLink = "";
  if (getFileRes.ok) {
    const fileData = await getFileRes.json();
    webViewLink = fileData.webViewLink;
  }
  
  return { fileId, webViewLink };
}

