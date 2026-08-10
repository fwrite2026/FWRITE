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
    console.error("Google Drive folder search failed. Status:", searchRes.status, "Details:", errorDetail);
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
    console.error("Google Drive folder creation failed. Status:", createRes.status, "Details:", errorDetail);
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
  lang = "en"
): Promise<{ fileId: string; webViewLink: string }> {
  // Step A: Get or create root folder "F-Write Reports"
  const rootFolderName = lang === "vi" ? "Báo cáo F-Write" : "F-Write Reports";
  const rootFolderId = await getOrCreateFolder(accessToken, rootFolderName);
  
  let parentFolderId = rootFolderId;

  // Step B: Get or create Class folder inside root
  const targetClass = className?.trim();
  if (targetClass) {
    parentFolderId = await getOrCreateFolder(accessToken, targetClass, parentFolderId);
  } else {
    const unassignedFolder = lang === "vi" ? "Lớp chưa phân loại" : "Unassigned Class";
    parentFolderId = await getOrCreateFolder(accessToken, unassignedFolder, parentFolderId);
  }

  // Step C: Get or create Student folder inside Class folder
  const targetStudent = studentName?.trim();
  if (targetStudent) {
    parentFolderId = await getOrCreateFolder(accessToken, targetStudent, parentFolderId);
  }
  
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
    console.error("Meta create error:", errText);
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
    console.error("Media upload error:", errText);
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
