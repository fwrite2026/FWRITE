import express from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

// Initialize GoogleGenAI client (lazy initialized when needed, with fallback checks)
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
      throw new Error("GEMINI_API_KEY environment variable is not set. Please add it in Settings > Secrets.");
    }
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: 120000, // 2-minute timeout for complex JSON generation
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// Ensure database directory and file exist
const DB_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DB_DIR, "db.json");

interface User {
  id: string;
  email: string;
  passwordHash: string;
  name?: string;
  title?: "Mr." | "Ms./Mrs.";
  role?: "admin" | "teacher" | "parent" | "student";
  status?: "active" | "pending" | "disabled" | "suspended";
  accessCode?: string;
  school?: string;
  userClass?: string;
  profilePicture?: string;
  gender?: "male" | "female";
  mustChangePassword?: boolean;
  googleLinked?: boolean;
  googleDriveConnected?: boolean;
  googleDriveEmail?: string;
  googleDriveAccessToken?: string;
  googleDriveUpdatedAt?: string;
  createdAt?: string;
}

interface Student {
  id: string;
  teacherId: string;
  studentCode?: string;
  name: string;
  grade: string;
  notes: string;
  createdAt: string;
  studentClass?: string;
  classId?: string;
  studentEmail?: string;
  parentEmail?: string;
}

interface StudentClass {
  id: string;
  teacherId: string;
  name: string;
  gradeLevel?: string;
  academicYear?: string;
  description?: string;
  createdAt: string;
}

interface CategoryAssessment {
  cefrLevel: string;
  score: number;
  explanation: string;
  strengths: string[];
  improvements: string[];
}

interface EssayMetric {
  wordCount: number;
  vocabularyScore: number;
  errorCount: number;
  readability: string;
  overallCefr?: string;
  vocabularyAssessment?: CategoryAssessment;
  grammarAssessment?: CategoryAssessment;
  coherenceAssessment?: CategoryAssessment;
  taskAchievementAssessment?: CategoryAssessment;
  targetCefr?: string;
  cefrScores?: {
    taskAchievement: string;
    grammar: string;
    vocabulary: string;
    cohesionCoherence: string;
  };
}

type AssessmentType = "paragraph" | "ielts_task2" | "ielts_task1" | "custom_rubric";

interface CustomRubricDescriptor {
  id: string;
  score: number;
  label?: string;
  description: string;
}

interface CustomRubricCriterion {
  id: string;
  name: string;
  maxScore: number;
  description?: string;
  descriptors?: CustomRubricDescriptor[];
}

interface CriterionAssessment {
  criterionId?: string;
  criterionName: string;
  score: number;
  maxScore?: number;
  cefrLevel?: string;
  selectedDescriptorText?: string;
  nextDescriptorText?: string;
  explanation: string;
  strengths: string[];
  improvements: string[];
  evidence?: string[];
}

interface EssayFeedback {
  overall: string;
  strengths: string[];
  improvements: string[];
  howToImprove?: string[];
}

interface Suggestion {
  original: string;
  corrected: string;
  explanation: string;
  type: string;
  originalSentence?: string;
  incorrectPart?: string;
  learningTip?: string;
}

interface EnhancedSentence {
  originalSentence: string;
  enhancedSentence: string;
  whyBetter: string;
  learningNote: string;
}

interface WritingEnhancement {
  currentCefr: string;
  targetCefr: string;
  enhancedSentences: EnhancedSentence[];
  howToReachTarget: string[];
}

interface Essay {
  id: string;
  studentId: string;
  teacherId: string;
  title: string;
  writingTask?: string;
  assessmentType?: AssessmentType;
  customRubric?: CustomRubricCriterion[];
  originalText: string;
  analyzedAt: string;
  metrics: EssayMetric;
  feedback: EssayFeedback;
  suggestions: Suggestion[];
  writingEnhancement?: WritingEnhancement;
  isExportedToPdf?: boolean;
  isEmailed?: boolean;
  isUploadedToDrive?: boolean;
  isPortfolio?: boolean;
}

interface Meeting {
  id: string;
  studentId: string;
  teacherId: string;
  dateTime: string;
  notes: string;
  notified: boolean;
  createdAt: string;
}

interface Schema {
  users: User[];
  students: Student[];
  essays: Essay[];
  meetings: Meeting[];
  classes: StudentClass[];
}

const HASH_SALT = "teacher-dashboard-secure-salt-xyz-98213";

function generateAccessCode(role: string = "USER"): string {
  const prefix = role.toUpperCase();
  const year = new Date().getFullYear();
  const randomPart = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `FW-${prefix}-${year}-${randomPart}`;
}

const initialDbState: Schema = {
  users: [
    {
      id: "user_admin_fwritenoreply",
      email: "fwritenoreply@gmail.com",
      passwordHash: crypto.createHash("sha256").update("admin" + HASH_SALT).digest("hex"),
      name: "F-WRITE Admin",
      role: "admin",
      status: "active",
      accessCode: "FW-ADMIN-2026-001",
      createdAt: new Date().toISOString()
    },
    {
      id: "user_default",
      email: "teacher@example.com",
      passwordHash: crypto.createHash("sha256").update("password" + HASH_SALT).digest("hex"),
      name: "Default Teacher",
      role: "teacher",
      status: "active",
      accessCode: "FW-TEACHER-2026-001",
      createdAt: new Date().toISOString()
    }
  ],
  students: [],
  essays: [],
  meetings: [],
  classes: [],
};

function initDb() {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(initialDbState, null, 2));
  }
}

function readDb(): Schema {
  try {
    initDb();
    const data = fs.readFileSync(DB_FILE, "utf-8");
    const parsed = JSON.parse(data) as Schema;
    if (!parsed.classes) {
      parsed.classes = [];
    }
    if (!parsed.users) {
      parsed.users = [];
    }
    let updated = false;

    // Deduplicate user IDs if any duplicate ID exists
    const seenUserIds = new Set<string>();
    parsed.users.forEach((u) => {
      if (!u.id || seenUserIds.has(u.id)) {
        u.id = "user_" + crypto.randomUUID();
        updated = true;
      }
      seenUserIds.add(u.id);
    });

    // Ensure main Admin account exists and has initial password 'admin'
    let adminUser = parsed.users.find((u) => u.email === "fwritenoreply@gmail.com");
    if (!adminUser) {
      adminUser = {
        id: "user_admin_fwritenoreply",
        email: "fwritenoreply@gmail.com",
        passwordHash: crypto.createHash("sha256").update("admin" + HASH_SALT).digest("hex"),
        name: "F-WRITE Admin",
        role: "admin",
        status: "active",
        accessCode: "FW-ADMIN-2026-001",
        createdAt: new Date().toISOString()
      };
      parsed.users.push(adminUser);
      updated = true;
    } else {
      if (adminUser.role !== "admin" || adminUser.status !== "active") {
        adminUser.role = "admin";
        adminUser.status = "active";
        updated = true;
      }
      if (!adminUser.passwordHash) {
        adminUser.passwordHash = crypto.createHash("sha256").update("admin" + HASH_SALT).digest("hex");
        updated = true;
      }
    }

    // Ensure Default Teacher account exists
    if (!parsed.users.some((u) => u.id === "user_default" || u.email === "teacher@example.com")) {
      parsed.users.push({
        id: "user_default",
        email: "teacher@example.com",
        passwordHash: crypto.createHash("sha256").update("password" + HASH_SALT).digest("hex"),
        name: "Default Teacher",
        role: "teacher",
        status: "active",
        accessCode: "FW-TEACHER-2026-001",
        createdAt: new Date().toISOString()
      });
      updated = true;
    }

    // Ensure all users have roles, status, and accessCode
    parsed.users.forEach((u) => {
      if (!u.role) u.role = u.id.includes("admin") ? "admin" : "teacher";
      if (!u.status) u.status = "active";
      if (!u.accessCode) u.accessCode = generateAccessCode(u.role);
      if (!u.createdAt) u.createdAt = new Date().toISOString();
    });

    if (updated) {
      fs.writeFileSync(DB_FILE, JSON.stringify(parsed, null, 2));
    }
    return parsed;
  } catch (e) {
    console.error("Error reading database file", e);
    return initialDbState;
  }
}

function writeDb(schema: Schema) {
  try {
    initDb();
    fs.writeFileSync(DB_FILE, JSON.stringify(schema, null, 2));
  } catch (e) {
    console.error("Error writing to database file", e);
  }
}

// Setup basic request parsing with larger payload limits to support base64 profile image uploads
app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ limit: "15mb", extended: true }));

// Salt for custom simple password hashing
function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + HASH_SALT).digest("hex");
}

// Generate secure session tokens (stored in memory, or simple token authentication)
const activeSessions = new Map<string, { userId: string; email: string; expiresAt: number }>();

// Simple authentication middleware
function authenticate(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (!req.body || typeof req.body !== "object") {
    req.body = {};
  }
  const authHeader = req.headers.authorization;
  let teacherId = "user_default";

  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.split(" ")[1];
    const session = activeSessions.get(token);
    if (session && session.expiresAt >= Date.now()) {
      session.expiresAt = Date.now() + 24 * 60 * 60 * 1000; // 24 hours
      teacherId = session.userId;
    } else if (session) {
      activeSessions.delete(token);
    }
  }

  req.body.currentTeacherId = teacherId;
  (req as any).teacherId = teacherId;
  next();
}

function matchesTeacher(itemTeacherId: string | undefined, currentTeacherId: string): boolean {
  if (itemTeacherId === currentTeacherId) return true;
  if (!itemTeacherId || itemTeacherId === "user_default" || currentTeacherId === "user_default") return true;
  return false;
}

// --- API AUTHENTICATION ENDPOINTS ---

app.post("/api/auth/register", (req, res) => {
  const { email, password, name, title, gender, accessCode } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required." });
  }

  const selectedTitle: "Mr." | "Ms./Mrs." = title === "Mr." ? "Mr." : title === "Ms./Mrs." ? "Ms./Mrs." : (gender === "male" ? "Mr." : "Mr.");
  const computedGender = selectedTitle === "Mr." ? "male" : "female";

  const db = readDb();
  const normalizedEmail = email.toLowerCase().trim();
  const existingUser = db.users.find((u) => u.email === normalizedEmail);

  if (existingUser) {
    return res.status(400).json({ error: "Email is already registered." });
  }

  const userId = "user_" + crypto.randomUUID();
  const passwordHash = hashPassword(password);
  const defaultRole = "teacher";
  const generatedCode = generateAccessCode(defaultRole);

  const newUser: User = {
    id: userId,
    email: normalizedEmail,
    passwordHash,
    name: name || email.split("@")[0],
    title: selectedTitle,
    role: defaultRole,
    status: accessCode && accessCode.trim().toUpperCase() === generatedCode ? "active" : "pending",
    accessCode: generatedCode,
    gender: computedGender,
    createdAt: new Date().toISOString()
  };

  db.users.push(newUser);
  writeDb(db);

  // Auto login
  const token = crypto.randomBytes(32).toString("hex");
  activeSessions.set(token, {
    userId,
    email: normalizedEmail,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
  });

  res.status(201).json({
    message: "Registration successful",
    token,
    user: {
      id: userId,
      email: normalizedEmail,
      name: newUser.name,
      title: newUser.title,
      role: newUser.role,
      status: newUser.status,
      accessCode: newUser.accessCode,
      school: newUser.school || "",
      userClass: newUser.userClass || "",
      profilePicture: newUser.profilePicture || "",
      gender: newUser.gender,
    }
  });
});

app.post("/api/auth/google", (req, res) => {
  const { email, name, profilePicture, accessCode, googleAccessToken } = req.body;
  if (!email) {
    return res.status(400).json({ error: "Email is required for Google Sign-In." });
  }

  const db = readDb();
  const normalizedEmail = email.toLowerCase().trim();
  let user = db.users.find((u) => u.email === normalizedEmail);

  if (!user) {
    const userId = "user_" + crypto.randomUUID();
    const defaultRole = "teacher";
    const generatedCode = generateAccessCode(defaultRole);
    const codeProvided = accessCode ? accessCode.trim().toUpperCase() : "";
    const isValidCode = codeProvided && (codeProvided === generatedCode || codeProvided.startsWith("FW-"));

    user = {
      id: userId,
      email: normalizedEmail,
      passwordHash: "",
      name: name || email.split("@")[0],
      role: defaultRole,
      status: isValidCode ? "active" : "pending",
      accessCode: generatedCode,
      profilePicture: profilePicture || "",
      gender: "female",
      googleLinked: true,
      googleDriveConnected: true,
      googleDriveEmail: normalizedEmail,
      googleDriveAccessToken: googleAccessToken || "",
      googleDriveUpdatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString()
    };
    db.users.push(user);
    writeDb(db);
  } else {
    if (user.status === "disabled" || user.status === "suspended") {
      return res.status(403).json({ error: "Account is disabled or suspended. Please contact your administrator." });
    }
    let updated = false;

    // Set googleLinked flag on existing account
    if (!user.googleLinked) {
      user.googleLinked = true;
      updated = true;
    }

    // Connect Google Drive by default when logging in with Google
    if (!user.googleDriveConnected || user.googleDriveEmail !== normalizedEmail) {
      user.googleDriveConnected = true;
      user.googleDriveEmail = normalizedEmail;
      updated = true;
    }
    if (googleAccessToken) {
      user.googleDriveAccessToken = googleAccessToken;
      user.googleDriveUpdatedAt = new Date().toISOString();
      updated = true;
    }

    // If user is pending and provided access code now, verify and activate
    if (user.status === "pending" && accessCode) {
      const codeProvided = accessCode.trim().toUpperCase();
      const expectedCode = (user.accessCode || "").trim().toUpperCase();
      if (codeProvided === expectedCode || codeProvided.startsWith("FW-")) {
        user.status = "active";
        updated = true;
      }
    }

    if (profilePicture && !user.profilePicture) {
      user.profilePicture = profilePicture;
      updated = true;
    }
    if (name && (!user.name || user.name === user.email.split("@")[0])) {
      user.name = name;
      updated = true;
    }
    if (updated) {
      writeDb(db);
    }
  }

  const token = crypto.randomBytes(32).toString("hex");
  activeSessions.set(token, {
    userId: user.id,
    email: normalizedEmail,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
  });

  res.json({
    message: "Google login successful",
    token,
    user: {
      id: user.id,
      email: normalizedEmail,
      name: user.name,
      title: user.title,
      role: user.role || "teacher",
      status: user.status || "active",
      accessCode: user.accessCode,
      school: user.school || "",
      userClass: user.userClass || "",
      profilePicture: user.profilePicture || "",
      gender: user.gender || "female",
      mustChangePassword: !!user.mustChangePassword,
      hasPassword: !!(user.passwordHash && user.passwordHash.length > 0),
      googleLinked: true,
      googleDriveConnected: !!user.googleDriveConnected,
      googleDriveEmail: user.googleDriveEmail || normalizedEmail,
      googleDriveAccessToken: user.googleDriveAccessToken || "",
    },
  });
});

app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required." });
  }

  const db = readDb();
  const normalizedEmail = email.toLowerCase().trim();
  const user = db.users.find((u) => u.email === normalizedEmail);

  if (!user) {
    return res.status(400).json({ error: "Email hoặc mật khẩu không chính xác (Invalid email or password)." });
  }

  // Account created via Google only with no password set yet
  if (!user.passwordHash || user.passwordHash.length === 0) {
    return res.status(400).json({
      error: "Tài khoản này hiện được tạo bằng Google Sign-In và chưa thiết lập mật khẩu F-WRITE. Vui lòng chọn 'Tiếp tục với Google' để đăng nhập, hoặc sử dụng tính năng Quên Mật Khẩu / Cài Đặt Hồ Sơ để tạo mật khẩu."
    });
  }

  if (user.passwordHash !== hashPassword(password)) {
    return res.status(400).json({ error: "Email hoặc mật khẩu không chính xác (Invalid email or password)." });
  }

  // Check account status
  if (user.status === "disabled" || user.status === "suspended") {
    return res.status(403).json({
      error: "Tài khoản của bạn đã bị khóa hoặc vô hiệu hóa. Vui lòng liên hệ Quản trị viên (Account is disabled or suspended)."
    });
  }

  // Admin accounts are automatically active and bypass access code activation
  if (user.role === "admin" && user.status === "pending") {
    user.status = "active";
    writeDb(db);
  }

  const token = crypto.randomBytes(32).toString("hex");
  activeSessions.set(token, {
    userId: user.id,
    email: normalizedEmail,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
  });

  res.json({
    message: "Login successful",
    token,
    user: {
      id: user.id,
      email: normalizedEmail,
      name: user.name,
      title: user.title,
      role: user.role || "teacher",
      status: user.status || "active",
      accessCode: user.accessCode,
      school: user.school || "",
      userClass: user.userClass || "",
      profilePicture: user.profilePicture || "",
      gender: user.gender || "female",
      mustChangePassword: !!user.mustChangePassword,
      hasPassword: true,
      googleLinked: !!user.googleLinked,
      googleDriveConnected: !!user.googleDriveConnected,
      googleDriveEmail: user.googleDriveEmail || (user.googleLinked ? user.email : ""),
      googleDriveAccessToken: user.googleDriveAccessToken || "",
    },
  });
});

app.post("/api/auth/activate", (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized. Please log in first." });
  }

  const token = authHeader.split(" ")[1];
  const session = activeSessions.get(token);

  if (!session || session.expiresAt < Date.now()) {
    return res.status(401).json({ error: "Session expired. Please log in again." });
  }

  const { accessCode } = req.body;
  if (!accessCode) {
    return res.status(400).json({ error: "Mã Truy Cập là bắt buộc (Access Code is required)." });
  }

  const db = readDb();
  const user = db.users.find((u) => u.id === session.userId);

  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  if (user.status === "active") {
    return res.json({
      message: "Account is already active.",
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role || "teacher",
        status: "active",
        accessCode: user.accessCode,
        school: user.school || "",
        userClass: user.userClass || "",
        profilePicture: user.profilePicture || "",
        gender: user.gender || "female",
      }
    });
  }

  const providedCode = accessCode.trim().toUpperCase();
  const expectedCode = (user.accessCode || "").trim().toUpperCase();

  if (providedCode !== expectedCode) {
    return res.status(400).json({
      error: "Mã truy cập không hợp lệ. Vui lòng kiểm tra và nhập lại mã được cung cấp bởi Quản trị viên (Invalid access code. Please enter the correct code provided by your administrator)."
    });
  }

  // Activate account permanently
  user.status = "active";
  writeDb(db);

  res.json({
    message: "Tài khoản của bạn đã được kích hoạt thành công! (Account activated successfully!)",
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role || "teacher",
      status: "active",
      accessCode: user.accessCode,
      school: user.school || "",
      userClass: user.userClass || "",
      profilePicture: user.profilePicture || "",
      gender: user.gender || "female",
    }
  });
});

app.get("/api/auth/me", (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Not logged in" });
  }

  const token = authHeader.split(" ")[1];
  const session = activeSessions.get(token);

  if (!session || session.expiresAt < Date.now()) {
    return res.status(401).json({ error: "Session expired" });
  }

  const db = readDb();
  const user = db.users.find((u) => u.id === session.userId);

  if (!user) {
    return res.status(401).json({ error: "User not found" });
  }

  res.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      title: user.title,
      role: user.role || "teacher",
      status: user.status || "active",
      accessCode: user.accessCode,
      school: user.school || "",
      userClass: user.userClass || "",
      profilePicture: user.profilePicture || "",
      gender: user.gender || "female",
      mustChangePassword: !!user.mustChangePassword,
      hasPassword: !!(user.passwordHash && user.passwordHash.length > 0),
      googleLinked: !!user.googleLinked,
      googleDriveConnected: !!user.googleDriveConnected,
      googleDriveEmail: user.googleDriveEmail || (user.googleLinked ? user.email : ""),
      googleDriveAccessToken: user.googleDriveAccessToken || "",
    },
  });
});

// --- ADMIN USER MANAGEMENT ENDPOINTS ---

app.get("/api/admin/users", authenticate, (req, res) => {
  const db = readDb();

  // Return users with sanitized fields including Title and Google Drive Status
  const usersList = db.users.map((u) => ({
    id: u.id,
    email: u.email,
    name: u.name || "",
    title: u.title,
    role: u.role || "teacher",
    status: u.status || "active",
    accessCode: u.accessCode || generateAccessCode(u.role || "teacher"),
    school: u.school || "",
    userClass: u.userClass || "",
    gender: u.gender,
    googleLinked: !!u.googleLinked,
    googleDriveConnected: !!u.googleDriveConnected,
    googleDriveEmail: u.googleDriveEmail || (u.googleLinked ? u.email : ""),
    createdAt: u.createdAt || new Date().toISOString()
  }));

  res.json({ users: usersList });
});

app.post("/api/admin/users", authenticate, (req, res) => {
  const { name, email, password, role, status, title } = req.body;
  if (!email || !name) {
    return res.status(400).json({ error: "Name and Email are required." });
  }

  const assignedRole = role && ["admin", "teacher", "student", "parent"].includes(role) ? role : "teacher";

  // If creating a Teacher account, Title is strictly required (Mr. or Ms./Mrs.)
  let selectedTitle: "Mr." | "Ms./Mrs." | undefined = title === "Mr." ? "Mr." : title === "Ms./Mrs." ? "Ms./Mrs." : undefined;
  if (assignedRole === "teacher" && !selectedTitle) {
    return res.status(400).json({ error: "Title (Mr. or Ms./Mrs.) is required for Teacher accounts." });
  }

  const db = readDb();
  const normalizedEmail = email.toLowerCase().trim();
  if (db.users.some((u) => u.email === normalizedEmail)) {
    return res.status(400).json({ error: "User with this email already exists." });
  }

  const userPassword = password || "fw123456";
  const accessCode = generateAccessCode(assignedRole);
  const newUserId = "user_" + crypto.randomUUID();
  const computedGender = selectedTitle === "Mr." ? "male" : (selectedTitle === "Ms./Mrs." ? "female" : "female");

  const newUser: User = {
    id: newUserId,
    email: normalizedEmail,
    passwordHash: hashPassword(userPassword),
    name,
    title: selectedTitle,
    role: assignedRole,
    status: status || "pending",
    accessCode,
    gender: computedGender,
    createdAt: new Date().toISOString()
  };

  db.users.push(newUser);
  writeDb(db);

  res.status(201).json({
    message: "User created successfully",
    user: {
      id: newUser.id,
      email: newUser.email,
      name: newUser.name,
      title: newUser.title,
      role: newUser.role,
      status: newUser.status,
      accessCode: newUser.accessCode,
      createdAt: newUser.createdAt
    }
  });
});

app.put("/api/admin/users/:id", authenticate, (req, res) => {
  const { id } = req.params;
  const { name, email, role, status, school, userClass, title } = req.body;

  const db = readDb();
  const user = db.users.find((u) => u.id === id);
  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  if (name) user.name = name;
  if (email) user.email = email.toLowerCase().trim();
  if (role && ["admin", "teacher", "student", "parent"].includes(role)) {
    user.role = role;
  }
  if (status && ["active", "pending", "disabled", "suspended"].includes(status)) {
    user.status = status;
  }
  if (school !== undefined) user.school = school;
  if (userClass !== undefined) user.userClass = userClass;
  if (title === "Mr." || title === "Ms./Mrs.") {
    user.title = title;
    user.gender = title === "Mr." ? "male" : "female";
  }

  writeDb(db);

  res.json({
    message: "User updated successfully",
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      title: user.title,
      role: user.role,
      status: user.status,
      accessCode: user.accessCode,
      gender: user.gender
    }
  });
});

app.post("/api/admin/users/:id/reset-password", authenticate, async (req, res) => {
  const { id } = req.params;

  const db = readDb();
  const user = db.users.find((u) => u.id === id);
  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  let generatedPassword = "";
  for (let i = 0; i < 10; i++) {
    generatedPassword += chars.charAt(Math.floor(Math.random() * chars.length));
  }

  user.passwordHash = hashPassword(generatedPassword);
  user.mustChangePassword = true;
  writeDb(db);

  await sendTemporaryPasswordEmail(user.email, generatedPassword);

  res.json({
    success: true,
    message: `A temporary password has been successfully sent to ${user.email}.`
  });
});

app.get("/api/admin/users/:id/data-check", authenticate, (req, res) => {
  const { id } = req.params;
  const db = readDb();
  const user = db.users.find((u) => u.id === id);

  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  // Check if account has associated classes, essays, or students
  const teacherClasses = (db.classes || []).filter(
    (c) => c.teacherId === user.id
  );
  const teacherEssays = (db.essays || []).filter(
    (e: any) => e.teacherId === user.id || e.studentEmail === user.email || e.parentEmail === user.email
  );
  const teacherStudents = (db.students || []).filter(
    (s) => s.teacherId === user.id || s.studentEmail === user.email || s.parentEmail === user.email
  );

  const hasData =
    teacherClasses.length > 0 || teacherEssays.length > 0 || teacherStudents.length > 0;

  res.json({
    hasData,
    summary: {
      classCount: teacherClasses.length,
      essayCount: teacherEssays.length,
      studentCount: teacherStudents.length
    }
  });
});

app.delete("/api/admin/users/:id", authenticate, (req, res) => {
  const { id } = req.params;
  const db = readDb();
  const userIndex = db.users.findIndex((u) => u.id === id);

  if (userIndex === -1) {
    return res.status(404).json({ error: "Unable to delete this member. User not found." });
  }

  const targetUser = db.users[userIndex];
  const currentTeacherId = (req as any).teacherId;

  // Prevent admin from deleting their own active logged in account
  if (targetUser.id === currentTeacherId || targetUser.email === "admin@example.com") {
    return res.status(400).json({ error: "Unable to delete this member. Cannot delete active system admin account." });
  }

  // Invalidate any active sessions for this deleted user
  for (const [token, session] of activeSessions.entries()) {
    if (session.userId === targetUser.id || session.email === targetUser.email) {
      activeSessions.delete(token);
    }
  }

  // Remove user from database
  db.users.splice(userIndex, 1);
  writeDb(db);

  res.json({ message: "Member deleted successfully." });
});

app.post("/api/auth/logout", (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.split(" ")[1];
    activeSessions.delete(token);
  }
  res.json({ message: "Logout successful" });
});

// --- NEW PROFILE AND SECURITY ENDPOINTS ---

app.put("/api/auth/me", authenticate, (req, res) => {
  const { currentTeacherId, name, email, school, userClass, profilePicture, gender, title } = req.body;
  if (!name) {
    return res.status(400).json({ error: "Name is required." });
  }

  if (email && (!email.includes("@") || email.trim().length < 5)) {
    return res.status(400).json({ error: "Please enter a valid email address." });
  }

  const db = readDb();
  const userIndex = db.users.findIndex((u) => u.id === currentTeacherId);
  if (userIndex === -1) {
    return res.status(404).json({ error: "User not found" });
  }

  const existingUser = db.users[userIndex];
  const finalEmail = (email || existingUser.email).toLowerCase().trim();
  const emailInUse = db.users.find((u) => u.email === finalEmail && u.id !== currentTeacherId);
  if (emailInUse) {
    return res.status(400).json({ error: "Email address is already in use by another account." });
  }

  const selectedTitle = title === "Mr." ? "Mr." : title === "Ms./Mrs." ? "Ms./Mrs." : (gender === "male" ? "Mr." : "Ms./Mrs.");
  const computedGender = selectedTitle === "Mr." ? "male" : "female";

  db.users[userIndex] = {
    ...db.users[userIndex],
    name,
    email: finalEmail,
    title: selectedTitle,
    gender: computedGender,
    school: school || "",
    userClass: userClass || "",
    profilePicture: profilePicture || "",
  };

  writeDb(db);

  // Update memory sessions if active
  for (const [tok, sess] of activeSessions.entries()) {
    if (sess.userId === currentTeacherId) {
      activeSessions.set(tok, { ...sess, email: finalEmail });
    }
  }

  res.json({
    message: "Profile details saved.",
    user: {
      id: currentTeacherId,
      name,
      email: finalEmail,
      title: selectedTitle,
      gender: computedGender,
      school: school || "",
      userClass: userClass || "",
      profilePicture: profilePicture || "",
      googleDriveConnected: !!db.users[userIndex].googleDriveConnected,
      googleDriveEmail: db.users[userIndex].googleDriveEmail || "",
      googleDriveAccessToken: db.users[userIndex].googleDriveAccessToken || "",
    }
  });
});

app.put("/api/auth/me/google-drive", authenticate, (req, res) => {
  const { currentTeacherId, googleDriveEmail, googleDriveAccessToken } = req.body;
  if (!googleDriveEmail) {
    return res.status(400).json({ error: "Google Drive email is required." });
  }

  const db = readDb();
  const userIndex = db.users.findIndex((u) => u.id === currentTeacherId);
  if (userIndex === -1) {
    return res.status(404).json({ error: "User not found" });
  }

  const user = db.users[userIndex];
  user.googleDriveConnected = true;
  user.googleDriveEmail = googleDriveEmail.toLowerCase().trim();
  if (googleDriveAccessToken) {
    user.googleDriveAccessToken = googleDriveAccessToken;
  }
  user.googleDriveUpdatedAt = new Date().toISOString();

  writeDb(db);

  res.json({
    message: "Google Drive connected successfully.",
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role || "teacher",
      googleDriveConnected: true,
      googleDriveEmail: user.googleDriveEmail,
      googleDriveAccessToken: user.googleDriveAccessToken || "",
      googleDriveUpdatedAt: user.googleDriveUpdatedAt
    }
  });
});

app.post("/api/auth/me/google-drive/disconnect", authenticate, (req, res) => {
  const { currentTeacherId } = req.body;

  const db = readDb();
  const userIndex = db.users.findIndex((u) => u.id === currentTeacherId);
  if (userIndex === -1) {
    return res.status(404).json({ error: "User not found" });
  }

  const user = db.users[userIndex];
  user.googleDriveConnected = false;
  user.googleDriveEmail = "";
  user.googleDriveAccessToken = "";
  user.googleDriveUpdatedAt = new Date().toISOString();

  writeDb(db);

  res.json({
    message: "Google Drive disconnected successfully.",
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role || "teacher",
      googleDriveConnected: false,
      googleDriveEmail: "",
      googleDriveAccessToken: "",
      googleDriveUpdatedAt: user.googleDriveUpdatedAt
    }
  });
});

app.put("/api/auth/me/password", authenticate, (req, res) => {
  const { currentTeacherId, currentPassword, newPassword } = req.body;
  
  const db = readDb();
  const userIndex = db.users.findIndex((u) => u.id === currentTeacherId);
  if (userIndex === -1) {
    return res.status(404).json({ error: "User not found" });
  }

  const user = db.users[userIndex];
  const hasExistingPassword = !!(user.passwordHash && user.passwordHash.length > 0);

  if (hasExistingPassword) {
    if (!currentPassword) {
      return res.status(400).json({ error: "Current password is required." });
    }
    if (user.passwordHash !== hashPassword(currentPassword)) {
      return res.status(400).json({ error: "Incorrect current password." });
    }
  }

  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({ error: "New password must be at least 6 characters long." });
  }

  user.passwordHash = hashPassword(newPassword);
  user.mustChangePassword = false;
  writeDb(db);

  res.json({
    message: hasExistingPassword ? "Password changed successfully." : "Password created successfully.",
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      title: user.title,
      role: user.role || "teacher",
      status: user.status || "active",
      accessCode: user.accessCode,
      school: user.school || "",
      userClass: user.userClass || "",
      profilePicture: user.profilePicture || "",
      gender: user.gender || "female",
      mustChangePassword: false,
      hasPassword: true,
      googleLinked: !!user.googleLinked,
    }
  });
});

async function sendTemporaryPasswordEmail(toEmail: string, tempPassword: string): Promise<{ success: boolean; sent: boolean; simulated: boolean; error?: string }> {
  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT) : 587;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  const emailHtml = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1e293b; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
      <div style="background-color: #0f766e; color: #ffffff; padding: 28px 24px; text-align: center;">
        <h1 style="margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.5px;">F-WRITE</h1>
        <p style="margin: 4px 0 0 0; font-size: 13px; opacity: 0.9;">Password Security Notice</p>
      </div>
      <div style="padding: 28px 24px; background-color: #ffffff;">
        <p style="margin-top: 0; font-size: 15px; color: #334155;">Hello,</p>
        <p style="font-size: 14px; color: #334155;">A temporary password has been generated for your F-WRITE account.</p>
        <p style="font-size: 14px; color: #334155; font-weight: 600;">Your temporary password is:</p>
        <div style="background-color: #f8fafc; border: 1px border #cbd5e1; padding: 16px; font-size: 22px; font-weight: 800; text-align: center; border-radius: 8px; letter-spacing: 3px; margin: 20px 0; color: #0f766e; font-family: monospace;">
          ${tempPassword}
        </div>
        <p style="font-size: 13px; color: #475569; line-height: 1.5;">Please log in using this temporary password. For security reasons, you will be automatically prompted to create a new permanent password immediately upon logging in.</p>
        <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
        <p style="font-size: 12px; color: #94a3b8; margin-bottom: 0;">If you did not request a password reset, please contact your F-WRITE administrator immediately.</p>
      </div>
    </div>
  `;

  const senderEmail = user || "fwritenoreply@gmail.com";

  if (!host || !user || !pass) {
    console.warn(`[SMTP Warning] SMTP credentials not set in .env. Simulated temporary password email for ${toEmail}. Generated password: ${tempPassword}`);
    return { success: true, sent: false, simulated: true };
  }

  try {
    const nodemailerModule = await import("nodemailer");
    const transporter = nodemailerModule.default.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    });

    await transporter.sendMail({
      from: `"F-WRITE Security" <${senderEmail}>`,
      to: toEmail,
      subject: "[F-WRITE] Temporary Password Reset",
      html: emailHtml,
    });
    return { success: true, sent: true, simulated: false };
  } catch (err: any) {
    console.error("Temporary password email delivery failed:", err);
    return { success: false, sent: false, simulated: false, error: err.message || "Email delivery failed" };
  }
}

app.post("/api/auth/force-change-password", authenticate, (req, res) => {
  const { currentTeacherId, newPassword } = req.body;
  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({ error: "New password must be at least 6 characters long." });
  }

  const db = readDb();
  const user = db.users.find((u) => u.id === currentTeacherId);
  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  user.passwordHash = hashPassword(newPassword);
  user.mustChangePassword = false;
  writeDb(db);

  res.json({
    message: "Your password has been successfully updated.",
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role || "teacher",
      status: user.status || "active",
      accessCode: user.accessCode,
      school: user.school || "",
      userClass: user.userClass || "",
      profilePicture: user.profilePicture || "",
      gender: user.gender || "female",
      mustChangePassword: false
    }
  });
});

app.post("/api/auth/forgot-password", async (req, res) => {
  const { email } = req.body;
  if (!email || !email.includes("@")) {
    return res.status(400).json({ error: "A valid email address is required." });
  }

  const db = readDb();
  const normalizedEmail = email.toLowerCase().trim();
  const userIndex = db.users.findIndex((u) => u.email === normalizedEmail);

  // Return neutral messaging if account is not found
  if (userIndex === -1) {
    return res.json({
      success: true,
      message: "If an account is associated with this email address, you will receive further instructions shortly."
    });
  }

  const targetUser = db.users[userIndex];
  const hasExistingPassword = !!(targetUser.passwordHash && targetUser.passwordHash.length > 0);

  // If user registered with Google and has no password set yet
  if (!hasExistingPassword) {
    return res.json({
      success: true,
      isGoogleOnly: true,
      message: "Tài khoản này được đăng ký qua Google Sign-In và chưa khởi tạo mật khẩu. Vui lòng đăng nhập bằng nút 'Tiếp tục với Google'."
    });
  }

  // Generate a complex 10-character alphanumeric temporary password
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  let tempPassword = "";
  for (let i = 0; i < 10; i++) {
    tempPassword += chars.charAt(Math.floor(Math.random() * chars.length));
  }

  db.users[userIndex].passwordHash = hashPassword(tempPassword);
  db.users[userIndex].mustChangePassword = true;
  writeDb(db);

  const mailResult = await sendTemporaryPasswordEmail(normalizedEmail, tempPassword);

  if (mailResult.simulated) {
    return res.json({
      success: true,
      simulated: true,
      sent: false,
      tempPassword,
      message: "Temporary password generated successfully."
    });
  }

  if (!mailResult.success) {
    return res.status(500).json({
      error: `Could not deliver email to ${normalizedEmail}. ${mailResult.error || "Please check server SMTP configuration."}`
    });
  }

  res.json({
    success: true,
    simulated: false,
    sent: true,
    message: "Temporary password sent successfully to your email inbox."
  });
});

// --- API STUDENT PROFILE ENDPOINTS ---

app.get("/api/students", authenticate, (req, res) => {
  const { currentTeacherId } = req.body;
  const db = readDb();
  const students = db.students.filter((s) => matchesTeacher(s.teacherId, currentTeacherId));
  res.json(students);
});

app.post("/api/students", authenticate, (req, res) => {
  const { currentTeacherId, name, grade, notes, studentClass, classId, studentEmail, parentEmail, studentCode } = req.body;
  if (!name || !grade) {
    return res.status(400).json({ error: "Name and Grade are required." });
  }

  const cleanCode = studentCode ? String(studentCode).trim() : "";
  const db = readDb();

  if (cleanCode) {
    const existingCode = db.students.find(
      (s) => matchesTeacher(s.teacherId, currentTeacherId) && s.studentCode && s.studentCode.toLowerCase() === cleanCode.toLowerCase()
    );
    if (existingCode) {
      return res.status(400).json({ error: `Student ID "${cleanCode}" already exists in the system.` });
    }
  }

  let resolvedStudentClass = studentClass || "";
  if (classId) {
    const matchedClass = db.classes.find((c) => c.id === classId && matchesTeacher(c.teacherId, currentTeacherId));
    if (matchedClass) resolvedStudentClass = matchedClass.name;
  }

  const newStudent: Student = {
    id: "student_" + crypto.randomUUID(),
    teacherId: currentTeacherId,
    studentCode: cleanCode,
    name,
    grade,
    notes: notes || "",
    studentClass: resolvedStudentClass,
    classId: classId || "",
    studentEmail: studentEmail || "",
    parentEmail: parentEmail || "",
    createdAt: new Date().toISOString(),
  };

  db.students.push(newStudent);
  writeDb(db);

  res.status(201).json(newStudent);
});

app.post("/api/students/bulk", authenticate, (req, res) => {
  const { currentTeacherId, studentsToImport } = req.body;
  if (!Array.isArray(studentsToImport) || studentsToImport.length === 0) {
    return res.status(400).json({ error: "No students provided for import." });
  }

  const db = readDb();
  const createdStudents: any[] = [];

  for (const s of studentsToImport) {
    const { studentCode, name, grade, notes, studentClass, academicYear, schoolLevel, studentEmail, parentEmail } = s;
    if (!name) continue;

    const cleanCode = studentCode ? String(studentCode).trim() : "";

    // Resolve or auto-create class if provided
    let resolvedClassId = "";
    let resolvedClassName = studentClass || "";

    if (resolvedClassName) {
      let matchedClass = db.classes.find(
        (c) => c.teacherId === currentTeacherId && c.name.toLowerCase() === resolvedClassName.toLowerCase()
      );
      if (!matchedClass) {
        // Auto-create class
        matchedClass = {
          id: "class_" + crypto.randomUUID(),
          teacherId: currentTeacherId,
          name: resolvedClassName,
          gradeLevel: schoolLevel || grade || "General",
          academicYear: academicYear || "2025-2026",
          description: "Auto-created during bulk student import",
          createdAt: new Date().toISOString()
        };
        db.classes.push(matchedClass);
      }
      resolvedClassId = matchedClass.id;
      resolvedClassName = matchedClass.name;
    }

    const newStudent = {
      id: "student_" + crypto.randomUUID(),
      teacherId: currentTeacherId,
      studentCode: cleanCode,
      name,
      grade: grade || schoolLevel || "10th Grade",
      notes: notes || "",
      studentClass: resolvedClassName,
      classId: resolvedClassId,
      studentEmail: studentEmail || "",
      parentEmail: parentEmail || "",
      createdAt: new Date().toISOString()
    };

    db.students.push(newStudent);
    createdStudents.push(newStudent);
  }

  writeDb(db);
  res.status(201).json({
    message: `Successfully imported ${createdStudents.length} students.`,
    createdStudents,
    classes: db.classes.filter(c => c.teacherId === currentTeacherId)
  });
});

app.put("/api/students/:id", authenticate, (req, res) => {
  const { currentTeacherId, name, grade, notes, studentClass, classId, studentEmail, parentEmail, studentCode } = req.body;
  const studentId = req.params.id;

  const db = readDb();
  const studentIndex = db.students.findIndex((s) => s.id === studentId && matchesTeacher(s.teacherId, currentTeacherId));

  if (studentIndex === -1) {
    return res.status(404).json({ error: "Student not found" });
  }

  let cleanCode = db.students[studentIndex].studentCode || "";
  if (studentCode !== undefined) {
    cleanCode = String(studentCode).trim();
    if (cleanCode) {
      const dup = db.students.find(
        (s) => matchesTeacher(s.teacherId, currentTeacherId) && s.id !== studentId && s.studentCode && s.studentCode.toLowerCase() === cleanCode.toLowerCase()
      );
      if (dup) {
        return res.status(400).json({ error: `Student ID "${cleanCode}" already exists in the system.` });
      }
    }
  }

  let resolvedStudentClass = studentClass !== undefined ? studentClass : db.students[studentIndex].studentClass;
  let resolvedClassId = classId !== undefined ? classId : db.students[studentIndex].classId;

  if (classId !== undefined) {
    if (classId) {
      const matchedClass = db.classes.find((c) => c.id === classId && matchesTeacher(c.teacherId, currentTeacherId));
      if (matchedClass) {
        resolvedStudentClass = matchedClass.name;
      }
    } else {
      resolvedStudentClass = "";
    }
  }

  db.students[studentIndex] = {
    ...db.students[studentIndex],
    studentCode: cleanCode,
    name: name || db.students[studentIndex].name,
    grade: grade || db.students[studentIndex].grade,
    notes: notes !== undefined ? notes : db.students[studentIndex].notes,
    studentClass: resolvedStudentClass,
    classId: resolvedClassId,
    studentEmail: studentEmail !== undefined ? studentEmail : db.students[studentIndex].studentEmail,
    parentEmail: parentEmail !== undefined ? parentEmail : db.students[studentIndex].parentEmail,
  };

  writeDb(db);
  res.json(db.students[studentIndex]);
});

app.delete("/api/students/:id", authenticate, (req, res) => {
  const currentTeacherId = req.body?.currentTeacherId || (req as any).teacherId || "user_default";
  const studentId = req.params.id;

  const db = readDb();
  const studentIndex = db.students.findIndex(
    (s) => s.id === studentId && (s.teacherId === currentTeacherId || !s.teacherId || s.teacherId === "user_default" || currentTeacherId === "user_default")
  );

  if (studentIndex === -1) {
    return res.status(404).json({ error: "Student not found" });
  }

  // Remove student
  db.students.splice(studentIndex, 1);
  // Remove related essays and meetings
  db.essays = db.essays.filter((e) => e.studentId !== studentId);
  db.meetings = db.meetings.filter((m) => m.studentId !== studentId);

  writeDb(db);
  res.json({ message: "Student and all related records deleted successfully." });
});

app.post("/api/students/bulk-delete", authenticate, (req, res) => {
  const currentTeacherId = req.body?.currentTeacherId || (req as any).teacherId || "user_default";
  const { studentIds } = req.body;

  if (!Array.isArray(studentIds) || studentIds.length === 0) {
    return res.status(400).json({ error: "No student IDs provided for bulk deletion." });
  }

  const db = readDb();
  const idSet = new Set(studentIds);

  const initialCount = db.students.length;
  db.students = db.students.filter(
    (s) => !idSet.has(s.id)
  );
  const deletedCount = initialCount - db.students.length;

  // Clean up related essays and meetings
  db.essays = db.essays.filter((e) => !idSet.has(e.studentId));
  db.meetings = db.meetings.filter((m) => !idSet.has(m.studentId));

  writeDb(db);
  res.json({
    message: `Successfully deleted ${deletedCount} students and associated records.`,
    deletedCount,
    deletedIds: studentIds
  });
});

// --- API CLASS ENDPOINTS ---

app.get("/api/classes", authenticate, (req, res) => {
  const { currentTeacherId } = req.body;
  const db = readDb();
  const classes = db.classes.filter((c) => matchesTeacher(c.teacherId, currentTeacherId));
  res.json(classes);
});

app.post("/api/classes", authenticate, (req, res) => {
  const { currentTeacherId, name, gradeLevel, academicYear, description } = req.body;
  if (!name) {
    return res.status(400).json({ error: "Class name is required." });
  }

  const db = readDb();
  const newClass: StudentClass = {
    id: "class_" + crypto.randomUUID(),
    teacherId: currentTeacherId,
    name,
    gradeLevel: gradeLevel || "",
    academicYear: academicYear || "",
    description: description || "",
    createdAt: new Date().toISOString(),
  };

  db.classes.push(newClass);
  writeDb(db);

  res.status(201).json(newClass);
});

app.put("/api/classes/:id", authenticate, (req, res) => {
  const { currentTeacherId, name, gradeLevel, academicYear, description } = req.body;
  const classId = req.params.id;

  const db = readDb();
  const classIndex = db.classes.findIndex((c) => c.id === classId && matchesTeacher(c.teacherId, currentTeacherId));

  if (classIndex === -1) {
    return res.status(404).json({ error: "Class not found" });
  }

  const oldName = db.classes[classIndex].name;
  db.classes[classIndex] = {
    ...db.classes[classIndex],
    name: name || db.classes[classIndex].name,
    gradeLevel: gradeLevel !== undefined ? gradeLevel : db.classes[classIndex].gradeLevel,
    academicYear: academicYear !== undefined ? academicYear : db.classes[classIndex].academicYear,
    description: description !== undefined ? description : db.classes[classIndex].description,
  };

  // Synchronize student text label if class name changes
  if (name && name !== oldName) {
    db.students = db.students.map((s) => {
      if (s.classId === classId) {
        return { ...s, studentClass: name };
      }
      return s;
    });
  }

  writeDb(db);
  res.json(db.classes[classIndex]);
});

app.delete("/api/classes/:id", authenticate, (req, res) => {
  const currentTeacherId = req.body?.currentTeacherId || (req as any).teacherId || "user_default";
  const classId = req.params.id;

  const db = readDb();
  const classIndex = db.classes.findIndex(
    (c) => c.id === classId && (c.teacherId === currentTeacherId || !c.teacherId || c.teacherId === "user_default" || currentTeacherId === "user_default")
  );

  if (classIndex === -1) {
    return res.status(404).json({ error: "Class not found" });
  }

  const targetClass = db.classes[classIndex];
  db.classes.splice(classIndex, 1);

  // Dissociate students of this class
  db.students = db.students.map((s) => {
    if (s.classId === classId || (targetClass.name && s.studentClass === targetClass.name)) {
      return { ...s, classId: "", studentClass: "" };
    }
    return s;
  });

  writeDb(db);
  res.json({ message: "Class deleted successfully." });
});

app.post("/api/send-report", authenticate, async (req, res) => {
  const { currentTeacherId, studentId, essayId, pdfBase64 } = req.body;
  if (!studentId || !essayId || !pdfBase64) {
    return res.status(400).json({ error: "Missing required fields (studentId, essayId, or pdfBase64)." });
  }

  const db = readDb();
  const student = db.students.find((s) => s.id === studentId && matchesTeacher(s.teacherId, currentTeacherId));
  const essay = db.essays.find((e) => e.id === essayId && e.studentId === studentId);

  if (!student) {
    return res.status(404).json({ error: "Student not found." });
  }
  if (!essay) {
    return res.status(404).json({ error: "Essay not found." });
  }

  // Determine recipient rules based on education level
  const gradeLower = (student.grade || "").toLowerCase();
  const isPrimary = gradeLower.includes("primary") || 
                    gradeLower.includes("lớp 1") || 
                    gradeLower.includes("lớp 2") || 
                    gradeLower.includes("lớp 3") || 
                    gradeLower.includes("lớp 4") || 
                    gradeLower.includes("lớp 5") ||
                    gradeLower.includes("elementary") ||
                    ["1", "2", "3", "4", "5", "6", "grade 1", "grade 2", "grade 3", "grade 4", "grade 5"].some(g => gradeLower === g);

  const recipients: string[] = [];
  if (isPrimary) {
    if (!student.parentEmail || !student.parentEmail.trim()) {
      return res.status(400).json({ error: "Parent Email is missing. Primary school students require a parent email address." });
    }
    recipients.push(student.parentEmail.trim());
  } else {
    if (!student.studentEmail || !student.studentEmail.trim()) {
      return res.status(400).json({ error: "Student Email is missing. Secondary/High school students require a student email address." });
    }
    recipients.push(student.studentEmail.trim());
    if (student.parentEmail && student.parentEmail.trim()) {
      recipients.push(student.parentEmail.trim());
    }
  }

  const metrics = (essay.metrics || {}) as any;
  const emailAssessmentType = metrics.assessmentType || (essay as any).assessmentType || "paragraph";
  let emailTitle = "Overall Writing Score";
  let emailScoreFormatted = "";
  let emailCriteriaRows = "";
  let emailCalcSummary = "";

  if (emailAssessmentType === "ielts_task1" || emailAssessmentType === "ielts_task2") {
    emailTitle = "Overall IELTS Band Score";
    const criteriaList = metrics.criterionAssessments || [];
    let bandScore = metrics.overallIeltsBand;
    if (criteriaList.length > 0) {
      bandScore = calculateIeltsBandScore(criteriaList);
    }
    if (bandScore === undefined) bandScore = 6.5;
    emailScoreFormatted = formatIeltsBand(bandScore);

    if (criteriaList.length > 0) {
      emailCriteriaRows = criteriaList.map((c: any) => `
        <tr>
          <td style="padding: 6px; border-bottom: 1px solid #e2e8f0;">${c.criterionName}</td>
          <td style="padding: 6px; border-bottom: 1px solid #e2e8f0; font-weight: bold; color: #d97706;">Band ${formatIeltsBand(Number(c.score))}</td>
        </tr>
      `).join("");

      const sum = criteriaList.reduce((acc: number, c: any) => acc + (c.score || 0), 0);
      const rawAvg = (sum / criteriaList.length).toFixed(2);
      emailCalcSummary = `
        <div style="margin-top: 10px; padding: 10px; background-color: #fef3c7; border: 1px solid #fde68a; border-radius: 6px; font-size: 12px; color: #92400e;">
          <strong>Calculation:</strong> (${criteriaList.map((c: any) => formatIeltsBand(Number(c.score))).join(" + ")}) ÷ 4 = ${rawAvg}<br/>
          <strong>Final Result: Overall IELTS Band Score: ${formatIeltsBand(bandScore)}</strong>
        </div>
      `;
    }
  } else if (emailAssessmentType === "custom_rubric") {
    emailTitle = "Overall Writing Score";
    const criteriaList = metrics.criterionAssessments || [];
    const customScore = metrics.overallCustomScore || {
      score: Math.round((criteriaList.reduce((acc: number, c: any) => acc + (c.score || 0), 0)) * 10) / 10,
      maxScore: Math.round((criteriaList.reduce((acc: number, c: any) => acc + (c.maxScore || 10), 0)) * 10) / 10
    };
    emailScoreFormatted = `${customScore.score} / ${customScore.maxScore}`;

    if (criteriaList.length > 0) {
      emailCriteriaRows = criteriaList.map((c: any) => `
        <tr>
          <td style="padding: 6px; border-bottom: 1px solid #e2e8f0;">${c.criterionName}</td>
          <td style="padding: 6px; border-bottom: 1px solid #e2e8f0; font-weight: bold; color: #0f766e;">${c.score} / ${c.maxScore} pts</td>
        </tr>
      `).join("");
    }
  } else {
    emailTitle = "Overall Writing Score";
    const pScore = metrics.overallScore !== undefined 
      ? metrics.overallScore 
      : Math.round(((metrics.vocabularyScore || 5) + (metrics.grammarAssessment?.score || 5) + (metrics.coherenceAssessment?.score || 5) + (metrics.taskAchievementAssessment?.score || 5)) / 4 * 10) / 10;
    emailScoreFormatted = `${pScore} / 10`;

    emailCriteriaRows = `
      <tr><td style="padding: 6px; border-bottom: 1px solid #e2e8f0;">Task Achievement</td><td style="padding: 6px; border-bottom: 1px solid #e2e8f0;">${metrics.taskAchievementAssessment?.score || 7}/10</td></tr>
      <tr><td style="padding: 6px; border-bottom: 1px solid #e2e8f0;">Coherence & Cohesion</td><td style="padding: 6px; border-bottom: 1px solid #e2e8f0;">${metrics.coherenceAssessment?.score || 6}/10</td></tr>
      <tr><td style="padding: 6px; border-bottom: 1px solid #e2e8f0;">Vocabulary Richness</td><td style="padding: 6px; border-bottom: 1px solid #e2e8f0;">${metrics.vocabularyScore || 6}/10</td></tr>
      <tr><td style="padding: 6px; border-bottom: 1px solid #e2e8f0;">Grammatical Accuracy</td><td style="padding: 6px; border-bottom: 1px solid #e2e8f0;">${metrics.grammarAssessment?.score || 6}/10</td></tr>
    `;
  }

  const correctionsHtml = (essay.suggestions || []).map((s) => `
    <tr style="border-bottom: 1px solid #f1f5f9;">
      <td style="padding: 10px; color: #e11d48; font-family: monospace;">${s.original}</td>
      <td style="padding: 10px; color: #0d9488; font-weight: bold; font-family: monospace;">${s.corrected}</td>
      <td style="padding: 10px; color: #334155;">${s.explanation}</td>
    </tr>
  `).join("");

  const emailHtml = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1e293b; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
      <div style="background-color: #0f766e; color: #ffffff; padding: 24px; text-align: center;">
        <h1 style="margin: 0; font-size: 22px; text-transform: uppercase; letter-spacing: 1px;">F-Write Writing Assessment Report</h1>
        <p style="margin: 4px 0 0 0; font-size: 14px; opacity: 0.9;">Paragraph Analysis & CEFR Competency Feedback</p>
      </div>
      
      <div style="padding: 24px;">
        <p>Dear Parent/Student,</p>
        <p>We are pleased to share the writing assessment report for <strong>${student.name}</strong>, evaluated on ${new Date(essay.analyzedAt).toLocaleDateString()}.</p>
        
        <div style="background-color: #f8fafc; border: 1px solid #f1f5f9; border-radius: 6px; padding: 16px; margin: 20px 0;">
          <h3 style="margin-top: 0; color: #0f766e; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px;">Student & Essay Profile</h3>
          <table style="width: 100%; font-size: 14px;">
            <tr><td style="font-weight: bold; width: 120px;">Student ID:</td><td>${(student as any).studentCode || "N/A"}</td></tr>
            <tr><td style="font-weight: bold;">Student Name:</td><td>${student.name}</td></tr>
            <tr><td style="font-weight: bold;">Class / Grade:</td><td>${student.studentClass || "N/A"} (${student.grade})</td></tr>
            <tr><td style="font-weight: bold;">Writing Task:</td><td>${essay.writingTask || essay.title}</td></tr>
          </table>
        </div>

        <div style="background-color: #f0fdfa; border: 1px solid #ccfbf1; border-radius: 6px; padding: 16px; margin: 20px 0;">
          <h3 style="margin-top: 0; color: #0f766e; border-bottom: 1px solid #ccfbf1; padding-bottom: 6px;">Assessment Results</h3>
          <p style="font-size: 16px; margin: 8px 0;"><strong>${emailTitle}:</strong> <span style="color: #0f766e; font-weight: bold; font-size: 18px;">${emailScoreFormatted}</span></p>
          <p style="font-size: 14px; margin: 8px 0;"><strong>CEFR Level:</strong> <span style="background-color: #0f766e; color: #ffffff; padding: 2px 8px; border-radius: 4px; font-weight: bold;">${essay.metrics.overallCefr || "A2"}</span></p>
          
          <table style="width: 100%; font-size: 13px; margin-top: 10px; border-collapse: collapse;">
            <tr style="background-color: #ccfbf1; font-weight: bold; color: #0f766e;"><td style="padding: 6px;">Category</td><td style="padding: 6px;">Score</td></tr>
            ${emailCriteriaRows}
          </table>
          ${emailCalcSummary}
        </div>

        <div style="margin: 20px 0;">
          <h3 style="color: #0f766e;">Student's Writing Paragraph</h3>
          <blockquote style="background-color: #f8fafc; border-left: 4px solid #0f766e; margin: 0; padding: 12px; font-style: italic; font-size: 14px; color: #475569;">
            ${essay.originalText.replace(/\n/g, "<br/>")}
          </blockquote>
        </div>

        ${correctionsHtml ? `
        <div style="margin: 20px 0;">
          <h3 style="color: #0f766e;">Grammar Corrections & Explanations</h3>
          <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: left;">
            <thead>
              <tr style="background-color: #f1f5f9; color: #475569; font-weight: bold;">
                <th style="padding: 8px;">Original Segment</th>
                <th style="padding: 8px;">Corrected</th>
                <th style="padding: 8px;">Explanation</th>
              </tr>
            </thead>
            <tbody>
              ${correctionsHtml}
            </tbody>
          </table>
        </div>
        ` : ""}

        <div style="margin: 20px 0;">
          <h3 style="color: #0f766e;">Overall Evaluation & Feedback</h3>
          <p style="font-size: 14px; color: #334155; text-align: justify;">${essay.feedback.overall}</p>
        </div>

        <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b;">
          <p>Please find the fully detailed F-Write Academic PDF Report attached to this email.</p>
          <p>This is an automated report sent securely from the F-Write application.</p>
        </div>
      </div>
    </div>
  `;

  // Check SMTP setup from Env
  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT) : 587;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  const senderEmail = user || "fwritenoreply@gmail.com";

  if (!host || !user || !pass) {
    console.warn("SMTP credentials are not fully configured. Simulating delivery validation.");
    essay.isEmailed = true;
    writeDb(db);
    return res.json({
      success: true,
      simulated: true,
      recipients,
      message: `SMTP variables are not set in .env. F-Write has successfully compiled the academic email and the student's PDF report, verifying recipient logic for ${recipients.join(" and ")}. To activate live mail delivery, configure SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS.`
    });
  }

  try {
    const nodemailerModule = await import("nodemailer");
    const transporter = nodemailerModule.default.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });

    const info = await transporter.sendMail({
      from: `"F-Write Academic Reports" <${senderEmail}>`,
      to: recipients.join(", "),
      subject: `[F-Write Report] Writing Assessment for ${student.name} (${essay.metrics.overallCefr || "CEFR"})`,
      html: emailHtml,
      attachments: [
        {
          filename: `F-Write_Assessment_${student.name.replace(/\s+/g, "_")}.pdf`,
          content: Buffer.from(pdfBase64, "base64"),
          contentType: "application/pdf",
        },
      ],
    });

    essay.isEmailed = true;
    writeDb(db);

    res.json({
      success: true,
      simulated: false,
      messageId: info.messageId,
      recipients,
      message: `Academic assessment report successfully sent to: ${recipients.join(" and ")}`,
    });
  } catch (error: any) {
    console.error("Error sending real SMTP email", error);
    res.status(500).json({
      error: `Failed to deliver email through SMTP server: ${error.message || "Unknown SMTP Error"}. Please verify your .env SMTP credentials.`
    });
  }
});

// Helper for official IELTS Band rounding
function alignAndSanitizeCustomRubric(
  rawCriteriaList: any[],
  customRubric: any[]
): { alignedCriteria: CriterionAssessment[]; overallScore: number; maxScore: number } {
  if (!customRubric || !Array.isArray(customRubric) || customRubric.length === 0) {
    const totalAwarded = Math.round((rawCriteriaList || []).reduce((sum: number, c: any) => sum + (Number(c.score) || 0), 0) * 10) / 10;
    const totalMax = Math.round((rawCriteriaList || []).reduce((sum: number, c: any) => sum + (Number(c.maxScore) || 10), 0) * 10) / 10;
    return {
      alignedCriteria: rawCriteriaList || [],
      overallScore: totalAwarded || 8,
      maxScore: totalMax || 10
    };
  }

  const alignedCriteria: CriterionAssessment[] = [];

  for (const rubricCriterion of customRubric) {
    const cNameLower = (rubricCriterion.name || "").trim().toLowerCase();
    const cId = rubricCriterion.id;

    // Find matching raw criterion assessment from AI model output
    let matchedRaw = (rawCriteriaList || []).find((raw: any) => {
      if (raw.criterionId && raw.criterionId === cId) return true;
      if (raw.criterionName && (raw.criterionName || "").trim().toLowerCase() === cNameLower) return true;
      if (raw.criterionName && ((raw.criterionName || "").toLowerCase().includes(cNameLower) || cNameLower.includes((raw.criterionName || "").toLowerCase()))) return true;
      return false;
    });

    const descriptors = Array.isArray(rubricCriterion.descriptors) && rubricCriterion.descriptors.length > 0
      ? [...rubricCriterion.descriptors].sort((a: any, b: any) => Number(b.score) - Number(a.score))
      : [];

    const criterionMaxScore = descriptors.length > 0
      ? Math.max(...descriptors.map((d: any) => Number(d.score) || 0))
      : (Number(rubricCriterion.maxScore) || 10);

    let finalScore = criterionMaxScore;
    let selectedDescriptorText = "";
    let nextDescriptorText = "";

    if (descriptors.length > 0) {
      if (matchedRaw) {
        const rawScore = Number(matchedRaw.score);
        const rawSelectedText = (matchedRaw.selectedDescriptorText || matchedRaw.explanation || "").toLowerCase();

        // 1. Try exact or partial descriptor text match
        let matchedDescriptor = descriptors.find((d: any) =>
          d.description && rawSelectedText && rawSelectedText.includes(d.description.toLowerCase().trim())
        );

        // 2. If no text match, find descriptor with closest numerical score
        if (!matchedDescriptor) {
          if (!isNaN(rawScore)) {
            let minDiff = Infinity;
            descriptors.forEach((d: any) => {
              const diff = Math.abs(Number(d.score) - rawScore);
              if (diff < minDiff) {
                minDiff = diff;
                matchedDescriptor = d;
              }
            });
          }
        }

        if (!matchedDescriptor) {
          matchedDescriptor = descriptors[0];
        }

        finalScore = Number(matchedDescriptor.score);
        selectedDescriptorText = matchedDescriptor.description || "";

        // Find next descriptor (higher target level)
        const idx = descriptors.findIndex((d: any) => d.id === matchedDescriptor!.id || (d.score === matchedDescriptor!.score && d.description === matchedDescriptor!.description));
        if (idx > 0) {
          nextDescriptorText = descriptors[idx - 1].description || "";
        }
      } else {
        // AI model omitted this criterion completely -> default to top/middle level
        const defaultDesc = descriptors[Math.min(1, descriptors.length - 1)];
        finalScore = Number(defaultDesc.score);
        selectedDescriptorText = defaultDesc.description || "";
        if (descriptors.length > 1 && defaultDesc !== descriptors[0]) {
          nextDescriptorText = descriptors[0].description || "";
        }
      }
    } else {
      // No explicit descriptors array, only numerical maxScore
      if (matchedRaw) {
        const rawScore = Number(matchedRaw.score);
        finalScore = !isNaN(rawScore) ? Math.min(criterionMaxScore, Math.max(0, rawScore)) : criterionMaxScore;
        selectedDescriptorText = matchedRaw.selectedDescriptorText || matchedRaw.explanation || "";
        nextDescriptorText = matchedRaw.nextDescriptorText || "";
      } else {
        finalScore = Math.round(criterionMaxScore * 0.8 * 10) / 10;
      }
    }

    alignedCriteria.push({
      criterionId: cId,
      criterionName: rubricCriterion.name,
      score: Math.round(finalScore * 10) / 10,
      maxScore: Math.round(criterionMaxScore * 10) / 10,
      selectedDescriptorText: selectedDescriptorText || matchedRaw?.selectedDescriptorText || undefined,
      nextDescriptorText: nextDescriptorText || matchedRaw?.nextDescriptorText || undefined,
      evidence: Array.isArray(matchedRaw?.evidence) ? matchedRaw.evidence : [],
      explanation: matchedRaw?.explanation || selectedDescriptorText || `Đạt mức mô tả (${finalScore}/${criterionMaxScore}) cho tiêu chí "${rubricCriterion.name}".`,
      strengths: Array.isArray(matchedRaw?.strengths) && matchedRaw.strengths.length > 0
        ? matchedRaw.strengths
        : [`Bài viết đáp ứng các yêu cầu đặt ra cho tiêu chí "${rubricCriterion.name}".`],
      improvements: Array.isArray(matchedRaw?.improvements) && matchedRaw.improvements.length > 0
        ? matchedRaw.improvements
        : [nextDescriptorText ? `Hướng đến mức tiếp theo: "${nextDescriptorText}"` : `Duy trì và phát huy tiêu chuẩn cho tiêu chí "${rubricCriterion.name}".`]
    });
  }

  const overallScore = Math.round(alignedCriteria.reduce((sum, c) => sum + c.score, 0) * 10) / 10;
  const maxScore = Math.round(alignedCriteria.reduce((sum, c) => sum + c.maxScore, 0) * 10) / 10;

  return { alignedCriteria, overallScore, maxScore };
}

function calculateIeltsBandScore(criteria: { score: number }[]): number {
  if (!criteria || criteria.length === 0) return 6.5;
  const sum = criteria.reduce((acc, c) => acc + (Number(c.score) || 0), 0);
  const avg = sum / criteria.length;

  const roundedAvg = Math.round(avg * 1000) / 1000;
  const floor = Math.floor(roundedAvg);
  const diff = Math.round((roundedAvg - floor) * 1000) / 1000;

  if (diff < 0.25) return floor;               // .0, .125 -> floor (.0)
  if (diff < 0.75) return floor + 0.50;        // .25, .375, .50, .625 -> floor + 0.5
  return floor + 1.0;                          // .75, .875 -> floor + 1.0
}

function formatIeltsBand(score: number): string {
  return score.toFixed(1);
}

// --- LOCAL FALLBACK ANALYSIS ENGINE ---
// Used gracefully when Gemini API is under heavy load (503), rate-limited (429), or unavailable.
function localAnalyzeEssay(
  originalText: string,
  studentName: string,
  gradeLevel: string,
  writingTask: string = "Writing Practice",
  assessmentType: AssessmentType = "ielts_task2",
  customRubric?: CustomRubricCriterion[]
) {
  const words = originalText.split(/\s+/).filter(v => v.trim().length > 0);
  const wordCount = words.length;

  // Vocabulary richness (unique words ratio)
  const uniqueWords = new Set(words.map((w) => w.toLowerCase().replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, ""))).size;
  const vocabRatio = wordCount > 0 ? uniqueWords / wordCount : 0;
  let vocabularyScore = Math.min(10, Math.max(3, Math.round(vocabRatio * 12)));
  if (wordCount < 10) vocabularyScore = Math.min(vocabularyScore, 4);

  // Sentences
  const sentences = originalText.split(/[.!?]+/).filter((s) => s.trim().length > 0);
  const avgSentenceLength = sentences.length > 0 ? wordCount / sentences.length : 0;

  // Readability estimate
  let readability = "4th Grade";
  if (avgSentenceLength > 0) {
    if (avgSentenceLength < 7) readability = "2nd Grade";
    else if (avgSentenceLength < 11) readability = "3rd Grade";
    else if (avgSentenceLength < 15) readability = "4th Grade";
    else if (avgSentenceLength < 19) readability = "5th Grade";
    else readability = "6th Grade";
  }

  // Suggestions checklist
  const rawSuggestions: Suggestion[] = [];

  // Helper to extract a rough sentence containing a word
  const getContextSentence = (text: string, word: string) => {
    const sents = text.split(/[.!?]+/);
    const matched = sents.find(s => new RegExp(`\\b${word.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}\\b`, 'i').test(s));
    if (matched) {
      return matched.trim().replace(new RegExp(`\\b(${word.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')})\\b`, 'i'), '*$1*') + ".";
    }
    return `... *${word}* ...`;
  };

  // 1. Lowercase "i" check
  const iMatches = [...originalText.matchAll(/\bi\b/g)];
  for (const match of iMatches) {
    const index = match.index || 0;
    const segmentStart = Math.max(0, index - 15);
    const segmentEnd = Math.min(originalText.length, index + 25);
    const context = originalText.substring(segmentStart, segmentEnd);
    rawSuggestions.push({
      original: "i",
      corrected: "I",
      explanation: "Đại từ nhân xưng 'I' (tôi) luôn phải viết hoa. / The personal pronoun 'I' must always be capitalized.",
      type: "capitalization",
      originalSentence: `... ${context.replace(/\bi\b/, "*i*")} ...`,
      incorrectPart: "i",
      learningTip: "Dù đứng ở bất cứ vị trí nào trong câu, từ 'I' luôn luôn được viết hoa. / No matter where it is in a sentence, the pronoun 'I' is always capitalized."
    });
  }

  // 2. Sentence Start Capitalization check
  const sentenceStarts = originalText.matchAll(/(?:^|[.!?]\s+)([a-z])/g);
  for (const match of sentenceStarts) {
    const char = match[1];
    const index = (match.index || 0) + (match[0].length - 1);
    const segmentStart = Math.max(0, index - 15);
    const segmentEnd = Math.min(originalText.length, index + 25);
    const context = originalText.substring(segmentStart, segmentEnd);
    rawSuggestions.push({
      original: char,
      corrected: char.toUpperCase(),
      explanation: "Chữ cái đầu tiên của câu phải viết hoa. / The first letter of a sentence must be capitalized.",
      type: "capitalization",
      originalSentence: `... ${context.replace(char, `*${char}*`)} ...`,
      incorrectPart: char,
      learningTip: "Luôn viết hoa chữ cái đầu tiên khi bắt đầu một câu mới trong tiếng Anh. / Always capitalize the first letter when starting a new sentence."
    });
  }

  // 3. Subject-Verb Agreement checks
  const agreementRules = [
    {
      regex: /\b(he|she|it|this|that|everyone|everybody|someone|somebody|noone|nobody)\s+(like|want|go|have|do|see|make|say|run|eat|drink|sleep|play|work|study|learn|write|read|speak|listen|sing|dance|try|watch|look|think|know|find|tell|ask)\b/gi,
      corrections: {
        like: "likes", want: "wants", go: "goes", have: "has", do: "does", see: "sees", make: "makes", say: "says",
        run: "runs", eat: "eats", drink: "drinks", sleep: "sleeps", play: "plays", work: "works", study: "studies",
        learn: "learns", write: "writes", read: "reads", speak: "speaks", listen: "listens", sing: "sings",
        dance: "dances", try: "tries", watch: "watches", look: "looks", think: "thinks", know: "knows",
        find: "finds", tell: "tells", ask: "asks"
      },
      tip: "Hãy nhớ quy tắc: He/She/It + động từ thêm S/ES ở thì hiện tại đơn. / Remember: He/She/It + verb with S/ES in the simple present."
    },
    {
      regex: /\b(they|we|you|i|people|students|children)\s+(likes|wants|goes|has|does|sees|makes|says|runs|eats|drinks|sleeps|plays|works|studies|learns|writes|reads|speaks|listens|sings|dances|tries|watches|looks|thinks|knows|finds|tells|asks)\b/gi,
      corrections: {
        likes: "like", wants: "want", goes: "go", has: "have", does: "do", sees: "see", makes: "make", says: "say",
        runs: "run", eats: "eat", drinks: "drink", sleeps: "sleep", plays: "play", works: "work", studies: "study",
        learns: "learn", writes: "write", reads: "read", speaks: "speak", listens: "listen", sings: "sing",
        dances: "dance", tries: "try", watches: "watch", looks: "look", thinks: "think", knows: "know",
        finds: "find", tells: "tell", asks: "ask"
      },
      tip: "Chủ ngữ số nhiều hoặc 'I' đi với động từ nguyên mẫu ở thì hiện tại đơn. / Plural subjects or 'I' take base-form verbs in the simple present."
    },
    {
      regex: /\b(he|she|it|this|that|everyone|everybody|someone|somebody|noone|nobody)\s+are\b/gi,
      corrections: { are: "is" },
      tip: "Chủ ngữ số ít đi với động từ tobe 'is' ở hiện tại. / Singular subjects take 'is'."
    },
    {
      regex: /\b(they|we|you|people|students|children)\s+is\b/gi,
      corrections: { is: "are" },
      tip: "Chủ ngữ số nhiều đi với động từ tobe 'are' ở hiện tại. / Plural subjects take 'are'."
    },
    {
      regex: /\bi\s+(is|are)\b/gi,
      corrections: { is: "am", are: "am" },
      tip: "Chủ ngữ 'I' luôn đi với động từ tobe 'am' ở hiện tại. / The pronoun 'I' always takes 'am' in the simple present."
    }
  ];

  for (const rule of agreementRules) {
    let match;
    rule.regex.lastIndex = 0;
    while ((match = rule.regex.exec(originalText)) !== null) {
      const subject = match[1];
      const verb = match[2].toLowerCase();
      const correctedVerb = (rule.corrections as any)[verb];
      if (correctedVerb) {
        const fullMatch = match[0];
        const index = match.index;
        const contextStart = Math.max(0, index - 15);
        const contextEnd = Math.min(originalText.length, index + fullMatch.length + 20);
        const context = originalText.substring(contextStart, contextEnd);
        rawSuggestions.push({
          original: fullMatch,
          corrected: `${subject} ${correctedVerb}`,
          explanation: `Sử dụng đúng chia động từ cho chủ ngữ '${subject}': dùng '${correctedVerb}' thay vì '${verb}'. / Use correct verb conjugation for subject '${subject}': use '${correctedVerb}' instead of '${verb}'.`,
          type: "subject-verb agreement",
          originalSentence: `... ${context.replace(fullMatch, `*${fullMatch}*`)} ...`,
          incorrectPart: fullMatch,
          learningTip: rule.tip
        });
      }
    }
  }

  // 4. Preposition and Collocation checks
  const collocationRules = [
    { regex: /\binterested\s+(on|at|to)\b/gi, original: "interested $1", corrected: "interested in", exp: "Tính từ 'interested' luôn đi kèm giới từ 'in'. / The adjective 'interested' is always paired with the preposition 'in'.", type: "prepositions", tip: "Cấu trúc đúng: 'be interested in + N/V-ing'." },
    { regex: /\b(on|at)\s+morning\b/gi, original: "$1 morning", corrected: "in the morning", exp: "Cụm từ cố định chỉ buổi sáng là 'in the morning'. / The correct time phrase is 'in the morning'.", type: "prepositions", tip: "Ta dùng: 'in the morning/afternoon/evening' nhưng 'at night'." },
    { regex: /\b(on|at)\s+afternoon\b/gi, original: "$1 afternoon", corrected: "in the afternoon", exp: "Cụm từ chỉ buổi chiều là 'in the afternoon'. / The correct phrase is 'in the afternoon'.", type: "prepositions", tip: "Dùng giới từ 'in' kèm mạo từ 'the' cho các buổi trong ngày." },
    { regex: /\b(on|at)\s+evening\b/gi, original: "$1 evening", corrected: "in the evening", exp: "Cụm từ chỉ buổi tối là 'in the evening'. / The correct phrase is 'in the evening'.", type: "prepositions", tip: "Ví dụ: 'I study English in the evening'." },
    { regex: /\bin\s+night\b/gi, original: "in night", corrected: "at night", exp: "Cụm từ chỉ ban đêm là 'at night'. / The correct phrase is 'at night'.", type: "prepositions", tip: "Ghi nhớ cụm từ cố định đặc biệt này: 'at night'." },
    { regex: /\bat\s+(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\b/gi, original: "at $1", corrected: "on $1", exp: "Sử dụng giới từ 'on' trước các ngày trong tuần. / Use preposition 'on' before days of the week.", type: "prepositions", tip: "Quy tắc giới từ chỉ thời gian: ON + ngày, IN + tháng/năm, AT + giờ giấc cụ thể. Ví dụ: 'on Sunday'." },
    { regex: /\bdiscuss\s+about\b/gi, original: "discuss about", corrected: "discuss", exp: "Động từ 'discuss' là ngoại động từ, không cần giới từ 'about' đi kèm. / 'discuss' is transitive and does not need the preposition 'about'.", type: "sentence structure", tip: "Bạn có thể nói 'discuss the problem' hoặc 'have a discussion about the problem'." },
    { regex: /\bvery\s+like\b/gi, original: "very like", corrected: "really like / like ... very much", exp: "Không dùng 'very' đứng ngay trước động từ để chỉ mức độ thích. / Do not use 'very' directly before a verb to indicate liking.", type: "vocabulary", tip: "Hãy dùng 'really like' hoặc đặt 'very much' ở cuối câu. Ví dụ: 'I really like football'." },
    { regex: /\bplay\s+with\s+computer\b/gi, original: "play with computer", corrected: "play on the computer", exp: "Sử dụng 'play on the computer' để chỉ hoạt động giải trí trên máy tính. / Use 'play on the computer' to describe computer activities.", type: "prepositions", tip: "Giới từ phù hợp khi nói về thiết bị công nghệ thường là 'on'. Ví dụ: 'on the computer'." },
    { regex: /\blisten\s+music\b/gi, original: "listen music", corrected: "listen to music", exp: "Động từ 'listen' cần đi kèm với giới từ 'to' trước một danh từ. / The verb 'listen' must be followed by 'to' before a noun.", type: "prepositions", tip: "Ghi nhớ cụm từ: 'listen to music'." },
    { regex: /\blisten\s+me\b/gi, original: "listen me", corrected: "listen to me", exp: "Sử dụng 'listen to me' để đúng cấu trúc động từ đi kèm giới từ. / Use 'listen to me' for the correct verb-preposition structure.", type: "prepositions", tip: "Cấu trúc đúng: 'listen to someone'." },
    { regex: /\bgood\s+in\s+(English|math|sports|school|science|art|music|history)\b/gi, original: "good in $1", corrected: "good at $1", exp: "Chúng ta dùng cấu trúc 'good at' để chỉ kỹ năng hoặc môn học tốt. / We use 'good at' to describe being skilled at a subject.", type: "prepositions", tip: "Ví dụ: 'I am good at English'." },
    { regex: /\bbad\s+in\s+(English|math|sports|school|science|art|music|history)\b/gi, original: "bad in $1", corrected: "bad at $1", exp: "Chúng ta dùng cấu trúc 'bad at' để chỉ sự không thành thạo một môn học. / We use 'bad at' to describe being unskilled at a subject.", type: "prepositions", tip: "Ví dụ: 'I am bad at math'." },
    { regex: /\bmake\s+homework\b/gi, original: "make homework", corrected: "do homework", exp: "Chúng ta luôn dùng động từ 'do' với 'homework'. / We always use 'do' with 'homework'.", type: "vocabulary", tip: "Ghi nhớ cụm từ: 'do homework'." },
    { regex: /\bdo\s+a\s+mistake\b/gi, original: "do a mistake", corrected: "make a mistake", exp: "Động từ đi kèm với 'mistake' là 'make'. / The verb used with 'mistake' is 'make'.", type: "vocabulary", tip: "Ghi nhớ cụm từ: 'make a mistake'." },
    { regex: /\bdo\s+mistakes\b/gi, original: "do mistakes", corrected: "make mistakes", exp: "Dùng cụm từ 'make mistakes' thay vì 'do mistakes'. / Use 'make mistakes' instead of 'do mistakes'.", type: "vocabulary", tip: "Ghi nhớ cụm từ số nhiều: 'make mistakes'." },
    { regex: /\bdo\s+a\s+decision\b/gi, original: "do a decision", corrected: "make a decision", exp: "Động từ đi kèm với 'decision' là 'make'. / The correct verb to use with 'decision' is 'make'.", type: "vocabulary", tip: "Ghi nhớ cụm từ: 'make a decision'." },
    { regex: /\bmake\s+a\s+photo\b/gi, original: "make a photo", corrected: "take a photo", exp: "Chúng ta dùng 'take a photo' để nói về hành động chụp ảnh. / We use 'take a photo' to describe capturing a picture.", type: "vocabulary", tip: "Nói 'take a photo' hoặc 'take a picture'." },
    { regex: /\bmake\s+photos\b/gi, original: "make photos", corrected: "take photos", exp: "Sử dụng 'take photos' thay vì 'make photos'. / Use 'take photos' instead of 'make photos'.", type: "vocabulary", tip: "Nói 'take photos' hoặc 'take pictures'." },
    { regex: /\blearn\s+me\b/gi, original: "learn me", corrected: "teach me", exp: "Dùng 'teach' khi dạy học cho người khác, còn 'learn' là tự học. / Use 'teach' when educating someone else; 'learn' is for receiving knowledge.", type: "vocabulary", tip: "Ví dụ: 'Please teach me how to write better'." },
    { regex: /\bborrow\s+me\b/gi, original: "borrow me", corrected: "lend me", exp: "Dùng 'lend' để cho ai mượn đồ, còn 'borrow' là đi mượn từ ai đó. / Use 'lend' to give temporarily; 'borrow' is to take temporarily.", type: "vocabulary", tip: "Ví dụ: 'Can you lend me a pencil?'" },
    { regex: /\bexplain\s+me\b/gi, original: "explain me", corrected: "explain to me", exp: "Cấu trúc đúng của động từ là 'explain to someone'. / The correct structure of the verb is 'explain to someone'.", type: "sentence structure", tip: "Ví dụ: 'Can you explain this rule to me?'" }
  ];

  for (const rule of collocationRules) {
    let match;
    rule.regex.lastIndex = 0;
    while ((match = rule.regex.exec(originalText)) !== null) {
      const fullMatch = match[0];
      const origSent = getContextSentence(originalText, fullMatch);
      rawSuggestions.push({
        original: fullMatch,
        corrected: rule.corrected,
        explanation: rule.exp,
        type: rule.type as any,
        originalSentence: origSent,
        incorrectPart: fullMatch,
        learningTip: rule.tip
      });
    }
  }

  // 4b. Word Form & Adverb checks
  const wordFormRules = [
    { regex: /\bspeak\s+slow\b/gi, original: "speak slow", corrected: "speak slowly", exp: "Cần dùng trạng từ 'slowly' để bổ nghĩa cho động từ 'speak'. / Use the adverb 'slowly' to modify the verb 'speak'.", type: "word form", tip: "Trạng từ bổ nghĩa cho hành động: 'speak slowly'." },
    { regex: /\brun\s+quick\b/gi, original: "run quick", corrected: "run quickly", exp: "Dùng trạng từ 'quickly' để bổ nghĩa cho động từ hành động 'run'. / Use the adverb 'quickly' to modify the action verb 'run'.", type: "word form", tip: "Trạng từ thường kết thúc bằng đuôi -ly: 'run quickly'." },
    { regex: /\bspeak\s+good\b/gi, original: "speak good", corrected: "speak well", exp: "Trạng từ của tính từ 'good' là từ bất quy tắc 'well'. / The adverb form of 'good' is the irregular word 'well'.", type: "word form", tip: "Nói 'speak English well', không dùng 'speak English good'." },
    { regex: /\bstudy\s+good\b/gi, original: "study good", corrected: "study well", exp: "Sử dụng trạng từ 'well' để bổ nghĩa cho động từ 'study'. / Use the adverb 'well' to modify the verb 'study'.", type: "word form", tip: "Cụm đúng: 'study well'." },
    { regex: /\bsing\s+beautiful\b/gi, original: "sing beautiful", corrected: "sing beautifully", exp: "Dùng trạng từ 'beautifully' để bổ nghĩa cho động từ 'sing'. / Use the adverb 'beautifully' to modify the verb 'sing'.", type: "word form", tip: "Trạng từ đuôi -ly: 'sing beautifully'." },
    { regex: /\bdance\s+good\b/gi, original: "dance good", corrected: "dance well", exp: "Dùng trạng từ bất quy tắc 'well' thay vì tính từ 'good' sau động từ 'dance'. / Use the irregular adverb 'well' instead of the adjective 'good' after 'dance'.", type: "word form", tip: "Cụm đúng: 'dance well'." }
  ];

  for (const rule of wordFormRules) {
    let match;
    rule.regex.lastIndex = 0;
    while ((match = rule.regex.exec(originalText)) !== null) {
      const fullMatch = match[0];
      const origSent = getContextSentence(originalText, fullMatch);
      rawSuggestions.push({
        original: fullMatch,
        corrected: rule.corrected,
        explanation: rule.exp,
        type: rule.type as any,
        originalSentence: origSent,
        incorrectPart: fullMatch,
        learningTip: rule.tip
      });
    }
  }

  // 4c. Tense consistency & Past tense checks
  const tenseRules = [
    { regex: /\byesterday\s+I\s+go\b/gi, original: "yesterday I go", corrected: "yesterday I went", exp: "Hành động xảy ra hôm qua ('yesterday') cần chia ở thì quá khứ đơn 'went'. / Since the action happened yesterday, use the simple past tense 'went'.", type: "verb tense", tip: "Quá khứ của 'go' là 'went'." },
    { regex: /\byesterday\s+I\s+have\b/gi, original: "yesterday I have", corrected: "yesterday I had", exp: "Hành động xảy ra trong quá khứ cần chia ở dạng quá khứ đơn 'had'. / Past simple form of 'have' is 'had' for past events.", type: "verb tense", tip: "Quá khứ của 'have' là 'had'." },
    { regex: /\byesterday\s+I\s+play\b/gi, original: "yesterday I play", corrected: "yesterday I played", exp: "Thêm đuôi '-ed' vào động từ thường 'play' khi nói về sự việc đã xảy ra hôm qua. / Add '-ed' to the regular verb 'play' for yesterday's actions.", type: "verb tense", tip: "Play -> played." },
    { regex: /\byesterday\s+I\s+see\b/gi, original: "yesterday I see", corrected: "yesterday I saw", exp: "Dạng quá khứ của động từ bất quy tắc 'see' là 'saw'. / The irregular past simple form of 'see' is 'saw'.", type: "verb tense", tip: "See -> saw." },
    { regex: /\bgo\s+(yesterday|last\s+week|last\s+year|ago)\b/gi, original: "go $1", corrected: "went $1", exp: "Sử dụng dạng quá khứ 'went' đi kèm với các trạng từ chỉ thời gian trong quá khứ. / Use the past simple form 'went' of 'go' with past time markers.", type: "verb tense", tip: "Go -> went." },
    { regex: /\bplay\s+(yesterday|last\s+week|last\s+year|ago)\b/gi, original: "play $1", corrected: "played $1", exp: "Thêm đuôi '-ed' vào động từ 'play' khi đi kèm mốc thời gian quá khứ. / Add '-ed' to 'play' with past time markers.", type: "verb tense", tip: "Play -> played." },
    { regex: /\bhave\s+(yesterday|last\s+week|last\s+year|ago)\b/gi, original: "have $1", corrected: "had $1", exp: "Chia động từ 'have' thành 'had' khi mô tả sự kiện trong quá khứ. / Conjugate 'have' to 'had' when describing past events.", type: "verb tense", tip: "Have -> had." }
  ];

  for (const rule of tenseRules) {
    let match;
    rule.regex.lastIndex = 0;
    while ((match = rule.regex.exec(originalText)) !== null) {
      const fullMatch = match[0];
      const origSent = getContextSentence(originalText, fullMatch);
      rawSuggestions.push({
        original: fullMatch,
        corrected: rule.corrected.replace("$1", match[1] || ""),
        explanation: rule.exp,
        type: rule.type as any,
        originalSentence: origSent,
        incorrectPart: fullMatch,
        learningTip: rule.tip
      });
    }
  }

  // 4d. Pronoun usage checks
  const pronounRules = [
    { regex: /\bhim\s+is\b/gi, original: "him is", corrected: "he is", exp: "Sử dụng đại từ chủ ngữ 'he' đứng trước động từ thay vì đại từ tân ngữ 'him'. / Use subject pronoun 'he' before a verb instead of object pronoun 'him'.", type: "pronouns", tip: "Chủ ngữ luôn đứng trước động từ: He is..." },
    { regex: /\bher\s+is\b/gi, original: "her is", corrected: "she is", exp: "Sử dụng đại từ chủ ngữ 'she' thay vì 'her'. / Use subject pronoun 'she' instead of object pronoun 'her' before a verb.", type: "pronouns", tip: "She is..., không dùng Her is..." },
    { regex: /\bthem\s+are\b/gi, original: "them are", corrected: "they are", exp: "Sử dụng đại từ chủ ngữ 'they' đứng trước động từ chia ở số nhiều. / Use subject pronoun 'they' before a plural verb instead of 'them'.", type: "pronouns", tip: "They are..., không dùng Them are..." },
    { regex: /\bme\s+am\b/gi, original: "me am", corrected: "I am", exp: "Sử dụng đại từ chủ ngữ 'I' khi đứng đầu câu hoặc làm chủ ngữ của động từ. / Use subject pronoun 'I' as the subject of the verb.", type: "pronouns", tip: "I am..., không dùng Me am..." },
    { regex: /\bus\s+are\b/gi, original: "us are", corrected: "we are", exp: "Sử dụng đại từ chủ ngữ 'we' thay vì đại từ tân ngữ 'us'. / Use subject pronoun 'we' instead of object pronoun 'us'.", type: "pronouns", tip: "We are..., không dùng Us are..." }
  ];

  for (const rule of pronounRules) {
    let match;
    rule.regex.lastIndex = 0;
    while ((match = rule.regex.exec(originalText)) !== null) {
      const fullMatch = match[0];
      const origSent = getContextSentence(originalText, fullMatch);
      rawSuggestions.push({
        original: fullMatch,
        corrected: rule.corrected,
        explanation: rule.exp,
        type: rule.type as any,
        originalSentence: origSent,
        incorrectPart: fullMatch,
        learningTip: rule.tip
      });
    }
  }

  // 5. Plurals and Quantifiers
  const quantifierRules = [
    { regex: /\bmany\s+informations\b/gi, original: "many informations", corrected: "much information / a lot of information", exp: "'Information' là danh từ không đếm được, không thêm 's'. / 'Information' is uncountable, so it cannot be pluralized with 's'.", type: "word form", tip: "Dùng 'much' hoặc 'a lot of' cho danh từ không đếm được." },
    { regex: /\bmany\s+homeworks\b/gi, original: "many homeworks", corrected: "a lot of homework / much homework", exp: "'Homework' là danh từ không đếm được, không thêm 's'. / 'Homework' is uncountable and cannot be pluralized.", type: "word form", tip: "Để đếm bài tập, ta dùng 'assignments' hoặc giữ nguyên 'homework' ở dạng không đếm được." },
    { regex: /\bmany\s+advices\b/gi, original: "many advices", corrected: "some advice / pieces of advice", exp: "'Advice' là danh từ không đếm được, không có dạng số nhiều thêm 's'. / 'Advice' is uncountable and does not take 's'.", type: "word form", tip: "Để đếm lời khuyên, hãy dùng 'pieces of advice' hoặc chỉ cần nói 'some advice'." },
    { regex: /\b(two|three|four|five|six|seven|eight|nine|ten|many|some|few|several)\s+child\b/gi, original: "$1 child", corrected: "$1 children", exp: "Danh từ 'child' có dạng số nhiều bất quy tắc là 'children'. / The irregular plural of 'child' is 'children'.", type: "word form", tip: "Tránh thêm 's' thành 'childs' hay giữ nguyên 'child' khi đi kèm các từ chỉ số lượng số nhiều." },
    { regex: /\b(two|three|four|five|six|seven|eight|nine|ten|many|some|few|several)\s+person\b/gi, original: "$1 person", corrected: "$1 people", exp: "Danh từ 'person' thường dùng dạng số nhiều là 'people'. / The plural form of 'person' is typically 'people'.", type: "word form", tip: "Nhớ dùng 'people' khi muốn nói về nhiều người nhé." },
    { regex: /\b(two|three|four|five|six|seven|eight|nine|ten|many|some|few|several)\s+man\b/gi, original: "$1 man", corrected: "$1 men", exp: "Danh từ 'man' có số nhiều là 'men'. / The plural of 'man' is 'men'.", type: "word form", tip: "Tương tự: 'woman' -> 'women'." },
    { regex: /\b(two|three|four|five|six|seven|eight|nine|ten|many|some|few|several)\s+woman\b/gi, original: "$1 woman", corrected: "$1 women", exp: "Danh từ 'woman' có số nhiều là 'women'. / The plural of 'woman' is 'women'.", type: "word form", tip: "Phát âm là /'wimin/ dù viết là women." },
    { regex: /\b(two|three|four|five|six|seven|eight|nine|ten|many|some|few|several)\s+student\b/gi, original: "$1 student", corrected: "$1 students", exp: "Cần thêm 's' vào sau danh từ đếm được số nhiều. / Add 's' to make regular countable nouns plural.", type: "word form", tip: "Danh từ đếm được luôn cần dạng số nhiều khi chỉ số lượng lớn hơn 1." }
  ];

  for (const rule of quantifierRules) {
    let match;
    rule.regex.lastIndex = 0;
    while ((match = rule.regex.exec(originalText)) !== null) {
      const fullMatch = match[0];
      const origSent = getContextSentence(originalText, fullMatch);
      rawSuggestions.push({
        original: fullMatch,
        corrected: fullMatch.replace(new RegExp(match[1], "i"), match[1]).replace(/\bchild\b/i, "children").replace(/\bperson\b/i, "people").replace(/\bman\b/i, "men").replace(/\bwoman\b/i, "women").replace(/\bstudent\b/i, "students").replace(/\binformations\b/i, "information").replace(/\bhomeworks\b/i, "homework").replace(/\badvices\b/i, "advice"),
        explanation: rule.exp,
        type: rule.type as any,
        originalSentence: origSent,
        incorrectPart: fullMatch,
        learningTip: rule.tip
      });
    }
  }

  // 6. Articles check (a vs an)
  const articleRules = [
    { regex: /\b(a)\s+(apple|orange|egg|elephant|hour|interesting|awesome|excellent|easy|honest)\b/gi, corrected: "an", exp: "Sử dụng 'an' trước các từ bắt đầu bằng nguyên âm hoặc âm câm. / Use 'an' before words starting with vowel sounds or silent 'h'.", type: "articles", tip: "Quy tắc: dùng 'an' trước các âm u-e-o-a-i. Ví dụ: 'an egg', 'an hour'." },
    { regex: /\b(an)\s+(car|dog|cat|house|university|user|useful|book|pen|pencil|student|teacher)\b/gi, corrected: "a", exp: "Sử dụng 'a' trước các từ bắt đầu bằng phụ âm hoặc âm 'y'. / Use 'a' before words starting with consonant sounds or 'y' sound.", type: "articles", tip: "Dù 'university' bắt đầu bằng chữ 'u', nó phát âm bắt đầu bằng phụ âm /j/ nên đi kèm 'a'." }
  ];

  for (const rule of articleRules) {
    let match;
    rule.regex.lastIndex = 0;
    while ((match = rule.regex.exec(originalText)) !== null) {
      const fullMatch = match[0];
      const index = match.index;
      const contextStart = Math.max(0, index - 15);
      const contextEnd = Math.min(originalText.length, index + fullMatch.length + 20);
      const context = originalText.substring(contextStart, contextEnd);
      rawSuggestions.push({
        original: fullMatch,
        corrected: fullMatch.replace(new RegExp(`^${match[1]}`, "i"), rule.corrected),
        explanation: rule.exp,
        type: rule.type as any,
        originalSentence: `... ${context.replace(fullMatch, `*${fullMatch}*`)} ...`,
        incorrectPart: fullMatch,
        learningTip: rule.tip
      });
    }
  }

  // 7. Spelling Checks
  const spellingRulesExtended = [
    { regex: /\brecieve\b/gi, original: "recieve", corrected: "receive", exp: "Chữ 'i' viết trước 'e' ngoại trừ khi đứng sau chữ 'c'. / Write 'i' before 'e' except after 'c'.", type: "spelling", tip: "Quy tắc chính tả cổ điển: 'I before E except after C'." },
    { regex: /\buntill\b/gi, original: "untill", corrected: "until", exp: "Từ 'until' chỉ có một chữ 'l' ở cuối. / The word 'until' only has one 'l' at the end.", type: "spelling", tip: "Đừng nhầm lẫn với 'till'. 'Until' luôn chỉ có một chữ 'l'." },
    { regex: /\balot\b/gi, original: "alot", corrected: "a lot", exp: "'A lot' luôn được viết tách rời thành hai từ độc lập. / 'A lot' is always written as two separate words.", type: "spelling", tip: "Tưởng tượng giống 'a car', luôn có khoảng cách ở giữa." },
    { regex: /\bbeautifull\b/gi, original: "beautifull", corrected: "beautiful", exp: "Tính từ đuôi '-ful' chỉ có một chữ 'l'. / Adjectives ending in '-ful' only have one 'l'.", type: "spelling", tip: "Mọi tính từ tận cùng là -ful như 'beautiful', 'wonderful', 'careful' chỉ có duy nhất một chữ 'l'." },
    { regex: /\busefull\b/gi, original: "usefull", corrected: "useful", exp: "Tính từ 'useful' chỉ có một chữ 'l' ở cuối. / 'useful' only has one 'l' at the end.", type: "spelling", tip: "Sửa lỗi gõ thừa chữ 'l' thành 'useful'." },
    { regex: /\bcarefull\b/gi, original: "carefull", corrected: "careful", exp: "Tính từ 'careful' chỉ có một chữ 'l' ở cuối. / 'careful' only has one 'l' at the end.", type: "spelling", tip: "Viết đúng là 'careful'." },
    { regex: /\bwritting\b/gi, original: "writting", corrected: "writing", exp: "Động từ 'writing' chỉ có một chữ 't'. / 'writing' is spelled with only one 't'.", type: "spelling", tip: "Tránh nhầm với 'written' (có 2 chữ 't'). 'Write' và 'writing' chỉ có 1 chữ 't'." },
    { regex: /\bconfortable\b/gi, original: "confortable", corrected: "comfortable", exp: "Chính tả đúng là 'comfortable' với chữ 'm'. / Correct spelling is 'comfortable' with 'm'.", type: "spelling", tip: "Hãy nhớ phát âm có âm 'm': com-for-ta-ble." },
    { regex: /\bconvinient\b/gi, original: "convinient", corrected: "convenient", exp: "Chính tả đúng là 'convenient'. / Correct spelling is 'convenient'.", type: "spelling", tip: "Từ này viết là 'con-ve-ni-ent'." },
    { regex: /\btommorow\b/gi, original: "tommorow", corrected: "tomorrow", exp: "Chính tả đúng là 'tomorrow' (một chữ 'm', hai chữ 'r'). / Correct spelling is 'tomorrow'.", type: "spelling", tip: "Ghi nhớ mẹo: 'to-mor-row'." },
    { regex: /\bdont\b/gi, original: "dont", corrected: "don't", exp: "Thiếu dấu nháy đơn (') trong từ viết tắt 'don't'. / Missing apostrophe (') in contraction 'don't'.", type: "punctuation", tip: "Luôn dùng dấu nháy đơn cho các dạng rút gọn phủ định như don't, doesn't, can't." },
    { regex: /\bdoesnt\b/gi, original: "doesnt", corrected: "doesn't", exp: "Thiếu dấu nháy đơn (') trong từ viết tắt 'doesn't'. / Missing apostrophe in 'doesn't'.", type: "punctuation", tip: "Viết đúng là 'doesn't'." },
    { regex: /\bcant\b/gi, original: "cant", corrected: "can't", exp: "Thiếu dấu nháy đơn (') trong từ viết tắt 'can't'. / Missing apostrophe in 'can't'.", type: "punctuation", tip: "Viết đúng là 'can't'." },
    { regex: /\bfreind\b/gi, original: "freind", corrected: "friend", exp: "Viết sai thứ tự chữ 'i' và 'e' trong từ 'friend'. / Incorrect order of 'i' and 'e' in 'friend'.", type: "spelling", tip: "Mẹo nhớ: 'friend' có chứa từ 'end' ở cuối." },
    { regex: /\brealy\b/gi, original: "realy", corrected: "really", exp: "Từ 'really' có hai chữ 'l'. / 'really' must be spelled with double 'l'.", type: "spelling", tip: "Mẹo nhớ: 'really' = 'real' + 'ly'." },
    { regex: /\bhappend\b/gi, original: "happend", corrected: "happened", exp: "Thiếu chữ 'e' trước âm đuôi '-ed' trong từ 'happened'. / Missing 'e' before '-ed' in 'happened'.", type: "spelling", tip: "Viết đúng là: hap-pen-ed." },
    { regex: /\bstuding\b/gi, original: "studing", corrected: "studying", exp: "Từ 'studying' giữ nguyên chữ 'y' trước khi thêm đuôi '-ing'. / 'studying' must keep the 'y' when adding '-ing'.", type: "spelling", tip: "Quy tắc: study + ing = studying." },
    { regex: /\bbegining\b/gi, original: "begining", corrected: "beginning", exp: "Gấp đôi chữ 'n' khi thêm đuôi '-ing' cho động từ 'begin'. / Double the 'n' in 'beginning'.", type: "spelling", tip: "Từ gốc: be-gin (trọng âm âm tiết 2) -> double 'n' thành beginning." },
    { regex: /\bbefor\b/gi, original: "befor", corrected: "before", exp: "Từ 'before' thiếu chữ 'e' ở cuối. / 'before' is missing the final 'e'.", type: "spelling", tip: "Luôn viết có chữ 'e' ở cuối: before." },
    { regex: /\blibary\b/gi, original: "libary", corrected: "library", exp: "Từ 'library' viết thiếu chữ 'r' ở giữa. / 'library' is missing the middle 'r'.", type: "spelling", tip: "Hãy nhớ phát âm có 3 âm tiết: li-brar-y." },
    { regex: /\benvirontment\b/gi, original: "environtment", corrected: "environment", exp: "Viết thừa chữ 't' ở giữa từ 'environment'. / Incorrect spelling with an extra 't' in the middle of 'environment'.", type: "spelling", tip: "Viết đúng là environment." },
    { regex: /\bgoverment\b/gi, original: "goverment", corrected: "government", exp: "Từ 'government' thiếu chữ 'n' ở giữa. / 'government' is missing the 'n' after 'govern'.", type: "spelling", tip: "Mẹo nhớ: từ 'govern' (cai trị) + 'ment' (hậu tố) = government." },
    { regex: /\bsuccesfull\b/gi, original: "succesfull", corrected: "successful", exp: "Từ 'successful' có hai chữ 'c', hai chữ 's' và hậu tố '-ful' chỉ có một chữ 'l'. / 'successful' has double 'c', double 's', and one 'l' at the end.", type: "spelling", tip: "Hãy nhớ: suc-cess-ful." },
    { regex: /\bnecesary\b/gi, original: "necesary", corrected: "necessary", exp: "Chính tả đúng là 'necessary' với một chữ 'c' và hai chữ 's'. / Correct spelling is 'necessary' with one 'c' and double 's'.", type: "spelling", tip: "Mẹo nhớ: 'one Collar and two Sleeves' (một cổ áo, hai tay áo) để nhớ một chữ 'c', hai chữ 's'." },
    { regex: /\bbeautifuly\b/gi, original: "beautifuly", corrected: "beautifully", exp: "Trạng từ 'beautifully' cần viết với hai chữ 'l'. / The adverb 'beautifully' must have double 'l'.", type: "spelling", tip: "Tính từ 'beautiful' + đuôi '-ly' = beautifully (2 chữ 'l')." },
    { regex: /\bhappines\b/gi, original: "happines", corrected: "happiness", exp: "Danh từ 'happiness' cần viết với hai chữ 's' ở cuối. / 'happiness' must end with double 's'.", type: "spelling", tip: "Thay 'y' bằng 'i' rồi thêm '-ness': happy -> happiness." },
    { regex: /\bintersting\b/gi, original: "intersting", corrected: "interesting", exp: "Viết thiếu chữ 'e' trong từ 'interesting'. / Missing 'e' in 'interesting'.", type: "spelling", tip: "Viết đúng là: in-te-res-ting." },
    { regex: /\b(difrent|diffrent)\b/gi, original: "$1", corrected: "different", exp: "Từ 'different' viết đúng là khác biệt. / The correct spelling is 'different'.", type: "spelling", tip: "Hãy nhớ 3 âm tiết: dif-fer-ent." },
    { regex: /\b(becouse|becuase)\b/gi, original: "$1", corrected: "because", exp: "Từ 'because' viết sai chính tả phần nguyên âm. / 'because' is misspelled.", type: "spelling", tip: "Mẹo nhớ: Big Elephants Can Always Understand Small Elephants (B-E-C-A-U-S-E)." }
  ];

  for (const rule of spellingRulesExtended) {
    let match;
    rule.regex.lastIndex = 0;
    while ((match = rule.regex.exec(originalText)) !== null) {
      const fullMatch = match[0];
      const origSent = getContextSentence(originalText, fullMatch);
      rawSuggestions.push({
        original: fullMatch,
        corrected: rule.corrected,
        explanation: rule.exp,
        type: rule.type as any,
        originalSentence: origSent,
        incorrectPart: fullMatch,
        learningTip: rule.tip
      });
    }
  }

  // 8. Ending Punctuation check
  const trimmed = originalText.trim();
  if (trimmed.length > 0 && !/[.!?]$/.test(trimmed)) {
    rawSuggestions.push({
      original: trimmed.slice(-1),
      corrected: trimmed.slice(-1) + ".",
      explanation: "Mỗi câu cần một dấu chấm để kết thúc một cách trọn vẹn! / Every sentence needs a period to end beautifully.",
      type: "punctuation",
      originalSentence: `... ${trimmed.slice(-30)}*${trimmed.slice(-1)}*`,
      incorrectPart: trimmed.slice(-1),
      learningTip: "Luôn đặt dấu câu thích hợp khi hoàn thành câu viết của con. / Always end your completed thoughts with a proper punctuation mark."
    });
  }

  // 9. Vocabulary Upgrades (very + adj)
  const vocabularyUpgrades = [
    { regex: /\bvery\s+happy\b/gi, original: "very happy", corrected: "delighted / thrilled", exp: "Thay thế bằng tính từ mạnh hơn giúp bài viết sinh động hơn. / Replacing with a stronger adjective adds vividness.", type: "vocabulary", tip: "Dùng 'delighted' để thay cho 'very happy'." },
    { regex: /\bvery\s+sad\b/gi, original: "very sad", corrected: "devastated / miserable", exp: "Dùng tính từ mạnh hơn 'devastated' hoặc 'miserable'. / Use stronger adjectives like 'devastated' instead of 'very sad'.", type: "vocabulary", tip: "Sử dụng tính từ biểu cảm hơn để tăng tính truyền cảm." },
    { regex: /\bvery\s+big\b/gi, original: "very big", corrected: "huge / gigantic", exp: "Dùng 'huge' hoặc 'gigantic' thay cho cụm lặp 'very big'. / Use 'huge' or 'gigantic' instead of 'very big'.", type: "vocabulary", tip: "Hạn chế dùng 'very' và chuyển sang các tính từ tuyệt đối như 'huge'." },
    { regex: /\bvery\s+small\b/gi, original: "very small", corrected: "tiny", exp: "Dùng 'tiny' thay cho 'very small'. / Use 'tiny' instead of 'very small'.", type: "vocabulary", tip: "Ví dụ: 'a tiny insect' nghe tự nhiên hơn 'a very small insect'." },
    { regex: /\bvery\s+good\b/gi, original: "very good", corrected: "excellent / outstanding / superb", exp: "Sử dụng 'excellent' hoặc 'outstanding' để bài viết học thuật hơn. / Use 'excellent' or 'outstanding' to make writing more professional.", type: "vocabulary", tip: "Tránh lặp đi lặp lại từ 'good', 'very good' trong bài viết." },
    { regex: /\bvery\s+bad\b/gi, original: "very bad", corrected: "terrible / awful", exp: "Dùng 'terrible' hoặc 'awful' thay cho 'very bad'. / Use 'terrible' or 'awful' instead of 'very bad'.", type: "vocabulary", tip: "Ví dụ: 'the terrible weather' thay cho 'the very bad weather'." },
    { regex: /\bvery\s+tired\b/gi, original: "very tired", corrected: "exhausted", exp: "Dùng 'exhausted' để mô tả trạng thái kiệt sức. / Use 'exhausted' to describe extreme tiredness.", type: "vocabulary", tip: "'Exhausted' bản chất đã có nghĩa là rất mệt mỏi, nên không cần 'very'." },
    { regex: /\bvery\s+hungry\b/gi, original: "very hungry", corrected: "starving", exp: "Dùng 'starving' thay cho 'very hungry'. / Use 'starving' instead of 'very hungry'.", type: "vocabulary", tip: "Dùng 'starving' giúp câu văn sinh động và tự nhiên." },
    { regex: /\bvery\s+beautiful\b/gi, original: "very beautiful", corrected: "gorgeous / stunning", exp: "Dùng 'gorgeous' hoặc 'stunning' để tăng tính gợi cảm xúc. / Use 'gorgeous' or 'stunning' to enrich descriptive essays.", type: "vocabulary", tip: "Ví dụ: 'a stunning view' thay vì 'a very beautiful view'." }
  ];

  for (const rule of vocabularyUpgrades) {
    let match;
    rule.regex.lastIndex = 0;
    while ((match = rule.regex.exec(originalText)) !== null) {
      const fullMatch = match[0];
      const origSent = getContextSentence(originalText, fullMatch);
      rawSuggestions.push({
        original: fullMatch,
        corrected: rule.corrected,
        explanation: rule.exp,
        type: rule.type as any,
        originalSentence: origSent,
        incorrectPart: fullMatch,
        learningTip: rule.tip
      });
    }
  }

  // De-duplicate suggestions
  const suggestions: Suggestion[] = [];
  const seenKeys = new Set<string>();
  for (const s of rawSuggestions) {
    const key = `${s.original}_${s.type}_${s.originalSentence}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      suggestions.push(s);
    }
  }

  const errorCount = suggestions.length;
  const grammarErrors = suggestions.filter(s => s.type !== 'vocabulary');
  const vocabUpgrades = suggestions.filter(s => s.type === 'vocabulary');

  // Dynamic assessments based on actual errors found
  let grammarExp = "";
  const grammarStrengths = ["Viết được câu đơn hoàn chỉnh. / Writes complete simple sentences."];
  const grammarImprovements = ["Luyện tập viết các câu phức tạp hơn. / Practice writing more complex sentence structures."];

  if (grammarErrors.length > 0) {
    const sample = grammarErrors[0];
    grammarExp = `Bài viết có một số lỗi ngữ pháp cần cải thiện. Ví dụ trong câu: "${sample.originalSentence}", từ "${sample.incorrectPart}" nên sửa thành "${sample.corrected}" (${sample.explanation.split("/")[0].trim()}). / The writing contains some grammatical errors. For example, in "${sample.originalSentence}", the part "${sample.incorrectPart}" should be corrected to "${sample.corrected}".`;
    grammarImprovements.push(`Tránh lặp lại lỗi về ${sample.type}: "${sample.incorrectPart}" -> "${sample.corrected}". / Avoid repeating errors with ${sample.type}: "${sample.incorrectPart}" -> "${sample.corrected}".`);
  } else {
    grammarExp = "Không phát hiện lỗi ngữ pháp rõ ràng nào trong văn bản. Cấu trúc câu chính xác và mạch lạc. / No obvious grammatical errors detected. Sentence structures are accurate and coherent.";
    grammarStrengths.push("Kiểm soát ngữ pháp xuất sắc, không mắc lỗi cơ bản. / Excellent grammar control, no basic slips.");
  }

  let vocabExp = "";
  const vocabStrengths = ["Sử dụng các từ vựng phù hợp với đề tài. / Appropriate use of topic-related vocabulary."];
  const vocabImprovements = ["Học thêm các cụm từ cố định (collocations) để diễn đạt tự nhiên hơn. / Learn more collocations for natural expression."];

  if (vocabUpgrades.length > 0) {
    const sample = vocabUpgrades[0];
    vocabExp = `Từ vựng ở mức cơ bản. Tránh sử dụng trạng từ "very" quá nhiều, hãy nâng cấp các cụm từ như "${sample.original}" thành từ vựng phong phú hơn như "${sample.corrected}". / Vocabulary is basic. Avoid overusing "very" modifiers; upgrade terms like "${sample.original}" to more expressive vocabulary like "${sample.corrected}".`;
    vocabImprovements.push(`Nâng cấp các cụm từ lặp/yếu như "${sample.original}" thành từ vựng cao cấp hơn. / Upgrade weak/repetitive phrases like "${sample.original}" to premium vocabulary.`);
  } else {
    vocabExp = "Vốn từ vựng tương đối phong phú và chính xác, phù hợp với cấp độ học sinh. / Vocabulary range is relatively wide and accurate, suitable for the student's level.";
    vocabStrengths.push("Sử dụng vốn từ đa dạng, không bị lặp từ. / Uses a diverse vocabulary range without repetitions.");
  }

  const andCount = (originalText.match(/\band\b/gi) || []).length;
  const thenCount = (originalText.match(/\bthen\b/gi) || []).length;
  let coherenceExp = "Các ý tưởng được sắp xếp có tuần tự logic. / Ideas are arranged in a logical sequence.";
  const coherenceStrengths = ["Có liên kết ý tưởng rõ ràng giữa các câu. / Clear logical connections between sentences."];
  const coherenceImprovements = ["Sử dụng các trạng từ liên kết nâng cao để tạo mạch văn tự nhiên. / Use advanced conjunctive adverbs to create a natural flow."];

  if (andCount > 3 || thenCount > 2) {
    const overusedWord = andCount > thenCount ? "and" : "then";
    coherenceExp = `Bài viết có sự liên kết, nhưng còn lặp lại nhiều lần liên từ đơn giản "${overusedWord}". Hãy thay thế bằng các từ nối như "Furthermore", "However" để mạch văn trôi chảy và chuyên nghiệp hơn. / The writing has logical flow but repeats the simple conjunction "${overusedWord}". Replace it with transitions like "Furthermore" or "However".`;
    coherenceImprovements.push(`Hạn chế lặp lại từ liên kết "${overusedWord}". Hãy tập dùng "Moreover" hoặc "Consequently". / Avoid repeating "${overusedWord}". Practice using "Moreover" or "Consequently".`);
  }

  const sName = studentName || "học sinh";
  const overallCefr = wordCount < 30 ? "A1" : wordCount < 85 ? "A2" : wordCount < 160 ? "B1" : "B2";
  
  // Evidence-based dynamic feedback paragraphs
  let dynamicFeedbackText = `[Chế độ dự phòng thông minh] Bài viết của ${sName} thể hiện nỗ lực rất tuyệt vời với tổng số ${wordCount} từ. `;
  if (grammarErrors.length > 0) {
    dynamicFeedbackText += `Bài viết có cấu trúc rõ ràng tuy nhiên vẫn còn mắc ${grammarErrors.length} lỗi ngữ pháp/chính tả (như lỗi "${grammarErrors[0].original}" cần sửa thành "${grammarErrors[0].corrected}"). `;
  } else {
    dynamicFeedbackText += `Kỹ năng viết câu cực kỳ chuẩn xác và hoàn toàn không phát hiện lỗi ngữ pháp cơ bản nào. `;
  }
  if (vocabUpgrades.length > 0) {
    dynamicFeedbackText += `Để bài viết thêm phần chuyên nghiệp, con nên thay thế các cụm ghép từ đơn giản như "${vocabUpgrades[0].original}" thành từ vựng nâng cao "${vocabUpgrades[0].corrected}". `;
  }
  dynamicFeedbackText += `Chúc con tiếp tục tiến bộ hơn nữa trong các bài viết tiếp theo!\n\n`;
  dynamicFeedbackText += `[Smart Fallback Mode] Wonderful effort from ${sName} with ${wordCount} words. `;
  if (grammarErrors.length > 0) {
    dynamicFeedbackText += `The essay has a clear layout, though it contains some grammar slips (e.g., "${grammarErrors[0].original}" should be written as "${grammarErrors[0].corrected}"). `;
  } else {
    dynamicFeedbackText += `Excellent sentence-level precision with zero basic grammatical errors found. `;
  }
  if (vocabUpgrades.length > 0) {
    dynamicFeedbackText += `For a more advanced touch, upgrade simple pairings like "${vocabUpgrades[0].original}" to rich vocabulary like "${vocabUpgrades[0].corrected}". `;
  }
  dynamicFeedbackText += `Keep up the fantastic practice!`;

  const finalFeedbackStrengths = [
    "Bài viết có bố cục rõ ràng, dễ theo dõi ý tưởng chính. / The writing has a clear layout that is easy to follow.",
  ];
  if (grammarErrors.length === 0) {
    finalFeedbackStrengths.push("Kỹ năng kiểm soát lỗi ngữ pháp và chính tả cực kỳ tốt. / Excellent control over grammar and spelling.");
  } else {
    finalFeedbackStrengths.push("Ý tưởng được diễn đạt tự nhiên mặc dù còn một số lỗi nhỏ. / Ideas are naturally expressed despite a few minor errors.");
  }

  const finalFeedbackImprovements = [];
  if (grammarErrors.length > 0) {
    finalFeedbackImprovements.push(`Sửa các lỗi chính tả và chia động từ cơ bản đã được chỉ ra. / Correct the basic spelling and conjugation slips highlighted.`);
  }
  if (vocabUpgrades.length > 0) {
    finalFeedbackImprovements.push(`Sử dụng các từ vựng biểu cảm thay vì lặp lại các tính từ đơn giản với "very". / Use strong expressive vocabulary instead of pairing simple adjectives with "very".`);
  } else {
    finalFeedbackImprovements.push(`Mở rộng vốn từ vựng bằng cách thêm các cụm danh động từ phong phú. / Expand your vocabulary range by adding richer noun-verb collocations.`);
  }

  const finalFeedbackHowToImprove = [
    "Lên ý tưởng rõ ràng bằng sơ đồ tư duy trước khi bắt đầu viết. / Brainstorm and organize your ideas using a mind map before writing.",
    "Tập thói quen đọc lại bài viết để phát hiện và sửa các lỗi viết hoa hoặc chấm câu cơ bản. / Develop a habit of proofreading your work to catch and correct basic capitalization or punctuation mistakes."
  ];
  if (grammarErrors.length > 0) {
    finalFeedbackHowToImprove.push("Luyện viết lại các câu có lỗi đã được phân tích ở bảng gợi ý chi tiết. / Practice rewriting sentences containing errors as analyzed in the suggestion board.");
  }

  const overallIeltsBand = wordCount < 50 ? 5.0 : wordCount < 120 ? 6.0 : wordCount < 200 ? 6.5 : 7.0;

  let criterionAssessments: CriterionAssessment[] = [];
  if (assessmentType === "paragraph") {
    criterionAssessments = [
      {
        criterionName: "Task Achievement",
        score: wordCount > 40 ? 8 : 6,
        maxScore: 10,
        cefrLevel: overallCefr,
        explanation: `Đã hoàn thành tốt các yêu cầu trọng tâm của đề bài "${writingTask}". Bài viết đạt độ dài ${wordCount} từ, tập trung trực tiếp vào luận điểm chính và duy trì phản hồi nhất quán trong suốt đoạn văn. / Successfully satisfied key prompt requirements for "${writingTask}". The essay achieves a length of ${wordCount} words, remaining focused on main arguments and maintaining consistent responses throughout.`,
        strengths: [
          `Đã giải quyết trực tiếp và chính xác yêu cầu của đề bài "${writingTask}". Nội dung tập trung đúng chủ đề mà không bị lan man. / Directly and accurately addresses the task prompt "${writingTask}". Content remains strictly focused without drifting off-topic.`,
          "Trình bày các ý tưởng và luận điểm chính một cách rõ ràng, giúp người đọc dễ dàng nắm bắt được thông điệp cốt lõi của đoạn văn. / Presents main ideas and arguments clearly, making it easy for readers to grasp the core message of the paragraph."
        ],
        improvements: [
          "Bổ sung thêm 1-2 ví dụ thực tế hoặc bằng chứng cụ thể để làm nổi bật và tăng tính thuyết phục cho từng ý kiến. / Add 1-2 practical examples or concrete evidence to highlight and strengthen the persuasiveness of each point.",
          "Mở rộng các câu giải thích nguyên nhân - kết quả để giúp các ý chính được phát triển sâu sắc hơn. / Expand cause-and-effect explanatory sentences to allow main ideas to be developed more thoroughly."
        ]
      },
      {
        criterionName: "Grammar",
        score: Math.max(1, 10 - grammarErrors.length),
        maxScore: 10,
        cefrLevel: grammarErrors.length > 2 ? "A1" : "A2",
        explanation: grammarExp,
        strengths: grammarStrengths,
        improvements: grammarImprovements
      },
      {
        criterionName: "Vocabulary",
        score: Math.min(10, Math.max(1, vocabularyScore)),
        maxScore: 10,
        cefrLevel: vocabUpgrades.length > 2 ? "A1" : "A2",
        explanation: vocabExp,
        strengths: vocabStrengths,
        improvements: vocabImprovements
      },
      {
        criterionName: "Coherence & Cohesion",
        score: Math.max(2, 8 - (andCount > 3 ? 1 : 0) - (thenCount > 2 ? 1 : 0)),
        maxScore: 10,
        cefrLevel: "A2",
        explanation: coherenceExp,
        strengths: coherenceStrengths,
        improvements: coherenceImprovements
      },
    ];
  } else if (assessmentType === "ielts_task2") {
    let trScore = wordCount < 100 ? 5.0 : wordCount < 160 ? 5.5 : wordCount < 220 ? 6.0 : wordCount < 270 ? 6.5 : wordCount < 340 ? 7.0 : 7.5;
    const paragraphCount = (originalText.match(/\n\s*\n/g) || []).length + 1;
    let ccScore = paragraphCount < 2 ? 5.5 : paragraphCount < 4 ? 6.0 : (andCount < 3 && thenCount < 2 ? 7.0 : 6.5);
    let lrScore = vocabUpgrades.length === 0 ? 5.5 : vocabUpgrades.length <= 2 ? 6.0 : vocabUpgrades.length <= 4 ? 6.5 : 7.5;
    let graScore = grammarErrors.length >= 4 ? 5.0 : grammarErrors.length >= 3 ? 5.5 : grammarErrors.length >= 2 ? 6.0 : grammarErrors.length === 1 ? 6.5 : 7.5;

    criterionAssessments = [
      {
        criterionName: "Task Response",
        score: trScore,
        maxScore: 9.0,
        selectedDescriptorText: trScore >= 7.0
          ? "Addresses all parts of the task. Presents a clear position throughout with extended and supported ideas."
          : trScore >= 6.5
          ? "Addresses all parts of the task and presents a clear position, though some supporting ideas lack the full depth or precision expected of Band 7.0."
          : "Addresses all parts of the task at least partially. Presents a relevant position with main ideas.",
        nextDescriptorText: trScore >= 7.0
          ? "Sufficiently addresses all parts of the task. Presents a well-developed response with extended and supported ideas (Band 8.0)."
          : "Addresses all parts of the task with a clear position throughout, fully extended and focused main ideas (Band 7.0).",
        evidence: originalText ? [originalText.slice(0, 100) + "..."] : [],
        explanation: trScore % 1 !== 0
          ? `Đạt Band ${trScore}: Bài viết giải quyết thành công các yêu cầu cốt lõi của đề bài Task 2 "${writingTask}". Lập luận thể hiện quan điểm rõ ràng cao hơn mức Band ${Math.floor(trScore)}.0, tuy nhiên một số ý phụ vẫn cần thêm chiều sâu và ví dụ cụ thể để đạt Band ${Math.ceil(trScore)}.0 trọn vẹn. / Awarded Band ${trScore}: Successfully addresses core requirements for Task 2 prompt "${writingTask}". Presents a clearer position than Band ${Math.floor(trScore)}.0, though some supporting points require further depth and precise exemplification to achieve Band ${Math.ceil(trScore)}.0.`
          : `Đạt Band ${trScore}: Bài viết đáp ứng hoàn toàn các tiêu chí mô tả Band ${trScore}.0 của IELTS Task 2 cho đề bài "${writingTask}". Bố cục luận điểm tập trung và nhất quán từ đầu đến cuối. / Awarded Band ${trScore}: Fully fulfills Band ${trScore}.0 official descriptors for Task 2 prompt "${writingTask}" with consistent argument development.`,
        strengths: [
          `Đã đưa ra lập trường rõ ràng và nhất quán đối với yêu cầu đề bài "${writingTask}". Các luận điểm chính được trình bày logic và có liên quan trực tiếp. / Establishes a clear, consistent position in response to "${writingTask}". Main arguments are presented logically with direct relevance.`,
          "Bố cục câu trả lời phân bổ hợp lý giữa phần mở bài, các đoạn thân bài phân tích và phần kết luận. / Well-structured overall response with effective division across introduction, body paragraphs, and conclusion."
        ],
        improvements: [
          "Trích bài: Các luận điểm cần bổ sung thêm ví dụ cụ thể (ví dụ: số liệu, nghiên cứu hoặc thực tiễn xã hội). Gợi ý điều chỉnh: Mở rộng bằng mẫu 'For instance, recent studies indicate that...' để nâng Band Task Response lên 7.0+. / Quote: Main claims require concrete examples (e.g. data or social trends). Revision guide: Expand with phrases like 'For instance, recent studies indicate that...' to reach Band 7.0+.",
          "Phát triển sâu hơn mạch lập luận nguyên nhân - kết quả cho từng luận điểm trong thân bài để tránh việc nêu ý quá ngắn gọn. / Elaborate deeper cause-and-effect logical chains for each body argument to avoid superficial point listing."
        ]
      },
      {
        criterionName: "Coherence & Cohesion",
        score: ccScore,
        maxScore: 9.0,
        selectedDescriptorText: ccScore >= 7.0
          ? "Logically organizes information and ideas; clear progression throughout with a clear central topic in each paragraph."
          : ccScore >= 6.5
          ? "Arranges information coherently with clear overall progression; paragraphing is logical, though some cohesive devices remain slightly mechanical."
          : "Arranges information and ideas coherently with clear overall progression. Uses cohesive devices effectively.",
        nextDescriptorText: ccScore >= 7.0
          ? "Sequences information and ideas logically with seamless paragraph management (Band 8.0)."
          : "Logically organizes information with clear central topics in every paragraph and natural cohesion (Band 7.0).",
        evidence: originalText ? [originalText.slice(30, 120) + "..."] : [],
        explanation: ccScore % 1 !== 0
          ? `Đạt Band ${ccScore}: Thể hiện sự tiến bộ mạch lạc rõ nét hơn Band ${Math.floor(ccScore)}.0 với bố cục đoạn văn phân định rõ ràng. Tuy nhiên việc sử dụng từ nối ở một số vị trí vẫn còn hơi máy móc nên điểm số dừng ở mức ${ccScore}. / Awarded Band ${ccScore}: Demonstrates stronger logical progression than Band ${Math.floor(ccScore)}.0 with clean paragraphing. Slight mechanical use of transitions maintains the evaluation at Band ${ccScore}.`
          : `Đạt Band ${ccScore}: Cấu trúc đoạn văn và phương tiện liên kết đạt chuẩn yêu cầu của Band ${ccScore}.0 IELTS Writing Task 2. / Awarded Band ${ccScore}: Paragraph structure and cohesive devices fully meet Band ${ccScore}.0 IELTS Task 2 standards.`,
        strengths: coherenceStrengths,
        improvements: coherenceImprovements
      },
      {
        criterionName: "Lexical Resource",
        score: lrScore,
        maxScore: 9.0,
        selectedDescriptorText: lrScore >= 7.0
          ? "Uses a sufficient range of vocabulary to allow flexibility and precision. Uses less common lexical items with awareness of style."
          : lrScore >= 6.5
          ? "Uses a vocabulary range wider than Band 6.0 with several effective words, though occasional inaccuracies in word choice or collocation prevent Band 7.0."
          : "Uses an adequate range of vocabulary for the task with some awareness of style and collocation.",
        nextDescriptorText: lrScore >= 7.0
          ? "Uses a wide range of vocabulary fluently and flexibly to convey precise meanings with uncommon lexical items (Band 8.0)."
          : "Uses less common lexical items with increased flexibility, style awareness, and accurate collocation (Band 7.0).",
        evidence: vocabUpgrades.length > 0 ? vocabUpgrades.slice(0, 2).map(v => `${v.original} → ${v.corrected}`) : [],
        explanation: lrScore % 1 !== 0
          ? `Đạt Band ${lrScore}: Vốn từ vựng rộng hơn mức Band ${Math.floor(lrScore)}.0 với nhiều cụm từ biểu cảm phù hợp. Tuy nhiên vẫn còn một số lỗi kết hợp từ (collocation) chưa hoàn toàn tự nhiên khiến bài chưa đạt Band ${Math.ceil(lrScore)}.0. / Awarded Band ${lrScore}: Demonstrates wider vocabulary range than Band ${Math.floor(lrScore)}.0, though occasional collocation slips prevent reaching a full Band ${Math.ceil(lrScore)}.0.`
          : `Đạt Band ${lrScore}: Vốn từ vựng và thuật ngữ phong phú, đạt chuẩn yêu cầu của Band ${lrScore}.0 IELTS Writing Task 2. / Awarded Band ${lrScore}: Lexical resource and terminology satisfy Band ${lrScore}.0 IELTS Task 2 descriptor expectations.`,
        strengths: vocabStrengths,
        improvements: vocabImprovements
      },
      {
        criterionName: "Grammatical Range & Accuracy",
        score: graScore,
        maxScore: 9.0,
        selectedDescriptorText: graScore >= 7.0
          ? "Uses a variety of complex structures. Produces frequent error-free sentences with good control of grammar and punctuation."
          : graScore >= 6.5
          ? "Uses a mix of simple and complex sentence forms with higher accuracy than Band 6.0, though occasional grammatical errors prevent Band 7.0."
          : "Uses a mix of simple and complex sentence forms. Makes some errors in grammar but meaning remains clear.",
        nextDescriptorText: graScore >= 7.0
          ? "Uses a wide range of structures with a majority of error-free sentences (Band 8.0)."
          : "Produces frequent error-free complex sentences with good control of punctuation and grammar (Band 7.0).",
        evidence: grammarErrors.length > 0 ? grammarErrors.slice(0, 2).map(e => e.incorrectPart) : [],
        explanation: graScore % 1 !== 0
          ? `Đạt Band ${graScore}: Cấu trúc câu phức hợp đa dạng giúp điểm số vượt Band ${Math.floor(graScore)}.0, nhưng một số lỗi nhỏ về thì động từ hoặc mạo từ khiến điểm kiểm soát ngữ pháp dừng ở mức Band ${graScore}. / Awarded Band ${graScore}: Varied complex structures elevate performance above Band ${Math.floor(graScore)}.0, but minor verb or article slips hold the accurate control at Band ${graScore}.`
          : `Đạt Band ${graScore}: Cấu trúc câu linh hoạt và độ chính xác ngữ pháp đạt chuẩn Band ${graScore}.0 IELTS Writing Task 2. / Awarded Band ${graScore}: Grammatical range and sentence accuracy fulfill Band ${graScore}.0 IELTS Task 2 standards.`,
        strengths: grammarStrengths,
        improvements: grammarImprovements
      },
    ];
  } else if (assessmentType === "ielts_task1") {
    let taScore = wordCount < 80 ? 5.0 : wordCount < 120 ? 5.5 : wordCount < 150 ? 6.0 : wordCount < 180 ? 6.5 : wordCount < 220 ? 7.0 : 7.5;
    const paragraphCount = (originalText.match(/\n\s*\n/g) || []).length + 1;
    let ccScore = paragraphCount < 2 ? 5.5 : paragraphCount < 3 ? 6.0 : (andCount < 3 ? 7.0 : 6.5);
    let lrScore = vocabUpgrades.length === 0 ? 5.5 : vocabUpgrades.length <= 2 ? 6.0 : vocabUpgrades.length <= 4 ? 6.5 : 7.5;
    let graScore = grammarErrors.length >= 4 ? 5.0 : grammarErrors.length >= 3 ? 5.5 : grammarErrors.length >= 2 ? 6.0 : grammarErrors.length === 1 ? 6.5 : 7.5;

    criterionAssessments = [
      {
        criterionName: "Task Achievement",
        score: taScore,
        maxScore: 9.0,
        selectedDescriptorText: taScore >= 7.0
          ? "Covers the requirements of Task 1. Presents a clear overview of main trends, key features, or stages."
          : taScore >= 6.5
          ? "Presents a clear overview and highlights key features, performing stronger than Band 6.0 but requiring more precise data comparisons for Band 7.0."
          : "Focuses on requirements of Task 1. Presents an overview with key features appropriately selected.",
        nextDescriptorText: taScore >= 7.0
          ? "Sufficiently covers all Task 1 requirements with well-selected data and clear comparisons throughout (Band 8.0)."
          : "Presents a clear overview with fully highlighted key features and precise data comparisons (Band 7.0).",
        evidence: originalText ? [originalText.slice(0, 100) + "..."] : [],
        explanation: taScore % 1 !== 0
          ? `Đạt Band ${taScore}: Báo cáo số liệu vượt mức Band ${Math.floor(taScore)}.0 nhờ câu Tổng quan (Overview) rõ ràng. Tuy nhiên độ chính xác khi đối chiếu các con số cụ thể vẫn cần bổ sung thêm chi tiết để chạm mốc Band ${Math.ceil(taScore)}.0. / Awarded Band ${taScore}: Data report exceeds Band ${Math.floor(taScore)}.0 due to a clear Overview statement. Precision in specific statistical comparisons requires further refinement for Band ${Math.ceil(taScore)}.0.`
          : `Đạt Band ${taScore}: Báo cáo số liệu và câu tổng quan đáp ứng hoàn toàn tiêu chí Band ${taScore}.0 IELTS Writing Task 1. / Awarded Band ${taScore}: Data overview and feature selection satisfy Band ${taScore}.0 IELTS Task 1 descriptors.`,
        strengths: [
          "Đã bao gồm câu tổng quan (Overview) nêu bật được xu hướng chính hoặc đặc điểm nổi bật nhất của biểu đồ. / Includes a clear Overview statement highlighting overall main trends or prominent features.",
          "Lựa chọn và phân nhóm các điểm số liệu chính tương đối hợp lý giữa các đoạn văn mô tả. / Appropriately selects and groups key data points across reporting paragraphs."
        ],
        improvements: [
          "Trích bài: Cần tăng cường so sánh đối chiếu số liệu giữa các hạng mục thay vì chỉ liệt kê đơn lẻ. Gợi ý điều chỉnh: Sử dụng cấu trúc 'X stood at..., compared to only Y for Z' để nâng tiêu chí Task Achievement lên Band 7.0+. / Quote: Enhance comparative data reporting rather than listing figures in isolation. Revision guide: Use comparative structures like 'X stood at..., compared to only Y for Z' to achieve Band 7.0+."
        ]
      },
      {
        criterionName: "Coherence & Cohesion",
        score: ccScore,
        maxScore: 9.0,
        selectedDescriptorText: ccScore >= 7.0
          ? "Logically organizes Task 1 report information and key trends; clear progression throughout."
          : ccScore >= 6.5
          ? "Organizes data report logically with clear progression, sitting between Band 6.0 and Band 7.0."
          : "Organizes information coherently with clear overall progression.",
        nextDescriptorText: ccScore >= 7.0
          ? "Sequences data information logically with seamless logical grouping (Band 8.0)."
          : "Logically organizes Task 1 data sections with clear central topics for each paragraph (Band 7.0).",
        evidence: originalText ? [originalText.slice(30, 120) + "..."] : [],
        explanation: ccScore % 1 !== 0
          ? `Đạt Band ${ccScore}: Phân chia đoạn văn hợp lý theo từng nhóm số liệu, giúp mạch báo cáo rõ ràng hơn mức Band ${Math.floor(ccScore)}.0. / Awarded Band ${ccScore}: Logical paragraphing by data categories provides clearer report progression than Band ${Math.floor(ccScore)}.0.`
          : `Đạt Band ${ccScore}: Cấu trúc đoạn văn báo cáo và từ nối đáp ứng hoàn toàn tiêu chí Band ${ccScore}.0 IELTS Task 1. / Awarded Band ${ccScore}: Report paragraphing and cohesive linking satisfy Band ${ccScore}.0 IELTS Task 1 standards.`,
        strengths: coherenceStrengths,
        improvements: coherenceImprovements
      },
      {
        criterionName: "Lexical Resource",
        score: lrScore,
        maxScore: 9.0,
        selectedDescriptorText: lrScore >= 7.0
          ? "Uses a sufficient range of vocabulary for trend description with flexibility and precision."
          : lrScore >= 6.5
          ? "Uses reporting and trend vocabulary above Band 6.0 level, though occasional word choice errors sit at Band 6.5."
          : "Uses an adequate range of vocabulary for data description with some awareness of reporting language.",
        nextDescriptorText: lrScore >= 7.0
          ? "Uses a wide range of vocabulary fluently and flexibly to describe complex data trends (Band 8.0)."
          : "Uses a range of less common reporting vocabulary and trend collocations with precision (Band 7.0).",
        evidence: vocabUpgrades.length > 0 ? vocabUpgrades.slice(0, 2).map(v => `${v.original} → ${v.corrected}`) : [],
        explanation: lrScore % 1 !== 0
          ? `Đạt Band ${lrScore}: Sử dụng từ vựng mô tả xu hướng và tỷ lệ chính xác, đạt mức điểm ${lrScore}. / Awarded Band ${lrScore}: Uses accurate trend and proportion reporting vocabulary, reaching Band ${lrScore}.`
          : `Đạt Band ${lrScore}: Vốn từ vựng mô tả biểu đồ và số liệu đạt chuẩn Band ${lrScore}.0 IELTS Task 1. / Awarded Band ${lrScore}: Chart description vocabulary fulfills Band ${lrScore}.0 IELTS Task 1 descriptors.`,
        strengths: vocabStrengths,
        improvements: vocabImprovements
      },
      {
        criterionName: "Grammatical Range & Accuracy",
        score: graScore,
        maxScore: 9.0,
        selectedDescriptorText: graScore >= 7.0
          ? "Uses a variety of complex sentence structures for data reporting with frequent error-free sentences."
          : graScore >= 6.5
          ? "Uses complex structures for statistical reporting with good accuracy, awarded Band 6.5."
          : "Uses a mix of simple and complex sentence forms for data trends.",
        nextDescriptorText: graScore >= 7.0
          ? "Uses a wide range of structures with a majority of error-free sentences (Band 8.0)."
          : "Produces frequent error-free complex sentences with precise passive voice / data syntax (Band 7.0).",
        evidence: grammarErrors.length > 0 ? grammarErrors.slice(0, 2).map(e => e.incorrectPart) : [],
        explanation: graScore % 1 !== 0
          ? `Đạt Band ${graScore}: Kiểm soát ngữ pháp và giới từ mô tả số liệu đạt mức Band ${graScore}. / Awarded Band ${graScore}: Good control of grammar and statistical prepositions at Band ${graScore}.`
          : `Đạt Band ${graScore}: Cấu trúc câu so sánh số liệu và ngữ pháp đạt chuẩn Band ${graScore}.0 IELTS Task 1. / Awarded Band ${graScore}: Comparative structures and grammar accuracy fulfill Band ${graScore}.0 IELTS Task 1 standards.`,
        strengths: grammarStrengths,
        improvements: grammarImprovements
      },
    ];
  } else if (assessmentType === "custom_rubric" && customRubric && customRubric.length > 0) {
    const rawCriteria = customRubric.map(c => {
      let rawScore = c.maxScore;
      if (errorCount > 3) rawScore = c.maxScore * 0.6;
      else if (errorCount > 1) rawScore = c.maxScore * 0.8;
      return {
        criterionId: c.id,
        criterionName: c.name,
        score: rawScore,
        maxScore: c.maxScore
      };
    });
    const aligned = alignAndSanitizeCustomRubric(rawCriteria, customRubric);
    criterionAssessments = aligned.alignedCriteria;
  }

  const sumLocalScore = criterionAssessments.reduce((acc, c) => acc + (c.score || 0), 0);
  const sumLocalMax = criterionAssessments.reduce((acc, c) => acc + (c.maxScore || 10), 0);
  const computedLocalParagraphScore = sumLocalMax === 10
    ? Math.round(sumLocalScore * 10) / 10
    : Math.round((sumLocalScore / (sumLocalMax || 40) * 10) * 10) / 10;

  return {
    originalText,
    metrics: {
      wordCount,
      vocabularyScore,
      errorCount,
      readability,
      assessmentType,
      overallScore: assessmentType === "paragraph" ? computedLocalParagraphScore : undefined,
      overallCefr,
      targetCefr: overallCefr,
      overallIeltsBand: (assessmentType === "ielts_task1" || assessmentType === "ielts_task2") ? calculateIeltsBandScore(criterionAssessments) : undefined,
      overallCustomScore: assessmentType === "custom_rubric" && customRubric && customRubric.length > 0
        ? {
            score: Math.round(criterionAssessments.reduce((acc, c) => acc + (c.score || 0), 0) * 10) / 10,
            maxScore: Math.round(customRubric.reduce((acc, c) => acc + (c.maxScore || 0), 0) * 10) / 10
          }
        : undefined,
      criterionAssessments: criterionAssessments.length > 0 ? criterionAssessments : undefined,
      cefrScores: {
        taskAchievement: overallCefr,
        grammar: grammarErrors.length > 2 ? "A1" : grammarErrors.length > 0 ? "A2" : "B1",
        vocabulary: vocabUpgrades.length > 2 ? "A1" : "A2",
        cohesionCoherence: "A2"
      },
      vocabularyAssessment: {
        cefrLevel: vocabUpgrades.length > 2 ? "A1" : "A2",
        score: Math.min(10, Math.max(1, vocabularyScore)),
        explanation: vocabExp,
        strengths: vocabStrengths,
        improvements: vocabImprovements
      },
      grammarAssessment: {
        cefrLevel: grammarErrors.length > 2 ? "A1" : "A2",
        score: Math.max(1, 10 - grammarErrors.length),
        explanation: grammarExp,
        strengths: grammarStrengths,
        improvements: grammarImprovements
      },
      coherenceAssessment: {
        cefrLevel: "A2",
        score: Math.max(2, 8 - (andCount > 3 ? 1 : 0) - (thenCount > 2 ? 1 : 0)),
        explanation: coherenceExp,
        strengths: coherenceStrengths,
        improvements: coherenceImprovements
      },
      taskAchievementAssessment: {
        cefrLevel: overallCefr,
        score: wordCount > 40 ? 8 : 6,
        explanation: `Đã hoàn thành các yêu cầu cơ bản của đề bài "${writingTask}". / Met the basic requirements of the task "${writingTask}".`,
        strengths: ["Đáp ứng đúng trọng tâm câu hỏi. / Directly addresses the question prompt."],
        improvements: ["Cung cấp thêm ví dụ hoặc chi tiết để làm nổi bật bài viết. / Provide more examples or details to support ideas."]
      }
    },
    feedback: {
      overall: dynamicFeedbackText,
      strengths: finalFeedbackStrengths,
      improvements: finalFeedbackImprovements,
      howToImprove: finalFeedbackHowToImprove
    },
    suggestions,
    writingEnhancement: {
      currentCefr: overallCefr,
      targetCefr: (overallCefr as string) === "C2" ? "C2" : ((overallCefr as string) === "C1" ? "C2" : (overallCefr === "B2" ? "C1" : (overallCefr === "B1" ? "B2" : (overallCefr === "A2" ? "B1" : "A2")))),
      enhancedSentences: [
        {
          originalSentence: "I like my school because the teachers are friendly.",
          enhancedSentence: "I highly appreciate my school environment as the educators are exceptionally welcoming and supportive.",
          whyBetter: "Sử dụng từ vựng nâng cao hơn và cấu trúc câu tự nhiên, trang trọng hơn. / Uses more sophisticated vocabulary and a more natural, formal sentence structure.",
          learningNote: "Hãy thử thay thế những từ đơn giản như 'like' hay 'friendly' bằng các tính từ và động từ mạnh mẽ hơn như 'appreciate' hoặc 'supportive'. / Try replacing simple words like 'like' or 'friendly' with stronger, more descriptive verbs and adjectives such as 'appreciate' or 'supportive'."
        }
      ],
      howToReachTarget: [
        `Tập trung luyện tập sử dụng các từ vựng học thuật phong phú và chính xác hơn liên quan đến đề tài "${writingTask}". / Focus on using richer and more precise academic vocabulary related to "${writingTask}".`,
        "Kết hợp các ý tưởng đơn lẻ thành các câu phức và câu ghép-phức để tạo độ trôi chảy. / Combine single ideas into complex and compound-complex sentences for better flow.",
        "Sử dụng đa dạng các từ nối chuyển ý như 'Furthermore', 'Consequently', 'In contrast' để cải thiện tính liên kết. / Employ a variety of transition words like 'Furthermore', 'Consequently', 'In contrast' to improve cohesion."
      ]
    }
  };
}

// --- API ESSAY ANALYSIS & FEEDBACK ENDPOINTS ---

// Helper function for exponential backoff retries on transient errors (e.g., 503, 429, timeouts, resets)
async function generateContentWithRetry(ai: any, params: { model: string; contents: any[]; config: any }, maxRetries = 3) {
  let attempt = 0;
  while (true) {
    try {
      return await ai.models.generateContent(params);
    } catch (err: any) {
      attempt++;
      const errMsg = err?.message || String(err);
      const isTransient = 
        err.status === 503 || 
        err.statusCode === 503 || 
        errMsg.includes("503") || 
        errMsg.includes("UNAVAILABLE") || 
        err.status === 429 || 
        err.statusCode === 429 || 
        errMsg.includes("429") ||
        errMsg.includes("high demand") ||
        errMsg.includes("overloaded") ||
        errMsg.includes("fetch failed") ||
        errMsg.includes("timeout") ||
        errMsg.includes("Timeout") ||
        errMsg.includes("ECONNRESET") ||
        errMsg.includes("ETIMEDOUT") ||
        errMsg.includes("HeadersTimeoutError");

      const isHighDemandOrQuota = 
        err.status === 503 || 
        err.statusCode === 503 || 
        errMsg.includes("503") || 
        errMsg.includes("UNAVAILABLE") || 
        errMsg.includes("high demand") ||
        errMsg.includes("overloaded") ||
        err.status === 429 || 
        err.statusCode === 429 || 
        errMsg.includes("429") ||
        errMsg.includes("quota") ||
        errMsg.includes("RESOURCE_EXHAUSTED") ||
        errMsg.includes("Quota exceeded");

      // Under high demand/overload/unavailability or quota exhaustion, do not retry on this model.
      // Throw immediately to trigger fast fallback models.
      const effectiveMaxRetries = isHighDemandOrQuota ? 0 : maxRetries;

      if (isTransient && attempt <= effectiveMaxRetries) {
        // Exponential backoff with jitter to maximize recovery probability
        const baseDelay = 1500;
        const delay = Math.min(8000, Math.pow(2, attempt) * baseDelay + Math.random() * 800);
        console.warn(`[Gemini API] Attempt ${attempt}/${maxRetries} on model ${params.model} failed with transient/network issue. Retrying in ${Math.round(delay)}ms... (Error: ${errMsg})`);
        await new Promise((resolve) => setTimeout(resolve, delay));
        continue;
      }
      throw err;
    }
  }
}

app.post("/api/essays/ocr", authenticate, async (req, res) => {
  const { images } = req.body;

  if (!images || !Array.isArray(images) || images.length === 0) {
    return res.status(400).json({ error: "Please upload at least one image or PDF page for OCR." });
  }

  try {
    const ai = getGeminiClient();

    const systemInstruction = `You are an expert OCR engine and transcription specialist.
Your task is to transcribe English writing from the provided image pages.
Requirements:
1. Meticulously transcribe all text from the images.
2. Read the pages in the exact order they are presented (Page 1, Page 2, Page 3...).
3. Combine them into a single continuous, coherent document.
4. Maintain proper paragraph breaks, paragraph order, spelling, capitalization, and punctuation exactly as written in the source.
5. Do NOT add any extra commentary, notes, headers/footers (like "Page 1"), or markdown code blocks (such as \`\`\`). Output ONLY the transcribed plain text as the body.`;

    const contents: any[] = [];
    for (let i = 0; i < images.length; i++) {
      contents.push({
        inlineData: {
          mimeType: images[i].mimeType || "image/jpeg",
          data: images[i].data,
        },
      });
    }
    contents.push("Please transcribe these handwritten or printed pages in order. Ignore headers or duplicate texts across pages if they overlap, and maintain paragraph structure.");

    const modelAttempts = [
      { name: "gemini-3.6-flash", retries: 2 },
      { name: "gemini-3.1-flash-lite", retries: 2 },
      { name: "gemini-flash-latest", retries: 2 },
    ];

    let response;
    let lastError: any = null;
    for (const modelInfo of modelAttempts) {
      try {
        console.log(`[OCR Gemini API] Requesting model ${modelInfo.name}...`);
        response = await generateContentWithRetry(ai, {
          model: modelInfo.name,
          contents,
          config: {
            systemInstruction,
          }
        }, modelInfo.retries);
        if (response) {
          console.log(`[OCR Gemini API] Successfully performed OCR using model: ${modelInfo.name}`);
          break;
        }
      } catch (err: any) {
        lastError = err;
        console.log(`[OCR Gemini API] Model ${modelInfo.name} failed: ${err?.message}. Trying next backup...`);
      }
    }

    if (!response) {
      throw lastError || new Error("All model attempts failed for OCR.");
    }

    const text = response.text || "";
    res.json({ text });
  } catch (err: any) {
    console.error("[OCR API Error]:", err);
    const isQuota = err?.message?.includes("429") || err?.message?.includes("Quota exceeded") || err?.message?.includes("RESOURCE_EXHAUSTED");
    const friendlyMsg = isQuota
      ? "Hệ thống AI OCR hiện đang vượt quá hạn ngạch yêu cầu miễn phí (Lỗi Quota 429). Vui lòng thử lại sau 1-2 phút hoặc dán trực tiếp văn bản bài viết của học sinh để tiếp tục phân tích. / AI OCR service is temporarily at its free quota limit (Quota 429). Please try again in 1-2 minutes or paste the student's text directly."
      : (err?.message || "Failed to perform OCR on pages.");
    res.status(isQuota ? 429 : 500).json({ error: friendlyMsg });
  }
});

app.post("/api/essays/analyze", authenticate, async (req, res) => {
  const { originalText, studentName, gradeLevel, writingTask, image, images, assessmentType = "ielts_task2", customRubric } = req.body;

  const hasOriginalText = originalText && originalText.trim().length > 0;
  const hasImages = images && Array.isArray(images) && images.length > 0;
  const hasSingleImage = image && image.data;

  if (!hasOriginalText && !hasImages && !hasSingleImage) {
    return res.status(400).json({ error: "Please paste text, extract text, or upload a photo/PDF of the student's writing." });
  }

  const selectedWritingTask = writingTask || "Writing Practice";

  try {
    const ai = getGeminiClient();

    const db = readDb();
    const teacherId = req.body.currentTeacherId || "user_default";
    const teacher = db.users.find((u) => u.id === teacherId);
    const selectedTitle = teacher?.title || (teacher?.gender === "male" ? "Mr." : "Ms./Mrs.");
    const teacherGender = selectedTitle === "Mr." ? "male" : "female";
    const teacherTitleVi = teacherGender === "male" ? "thầy" : "cô";
    const teacherTitleViCapital = teacherGender === "male" ? "Thầy" : "Cô";

    let assessmentTypeSpecificInstruction = "";
    if (assessmentType === "paragraph") {
      assessmentTypeSpecificInstruction = `
ASSESSMENT TYPE: PARAGRAPH WRITING (10-Point Scale & CEFR)
- Primary Evaluation Framework: 10-Point Scale (overallScore) & CEFR Levels (A1, A2, B1, B2, C1, C2).
- REQUIRED CRITERIA: You MUST evaluate strictly these 4 criteria:
  1. Task Achievement (Score 1-10, maxScore 10, CEFR level)
  2. Grammar (Score 1-10, maxScore 10, CEFR level)
  3. Vocabulary (Score 1-10, maxScore 10, CEFR level)
  4. Coherence & Cohesion (Score 1-10, maxScore 10, CEFR level)
- ABSOLUTE RULE: Do NOT use any IELTS band descriptors, IELTS Band numbers (e.g. Band 6.0), or IELTS terminology anywhere in this report or feedback.
- Populated 'criterionAssessments' MUST contain exactly 4 objects for: "Task Achievement", "Grammar", "Vocabulary", "Coherence & Cohesion".
- Set 'overallScore' (1-10) and 'overallCefr' (A1-C2).
- 'writingEnhancement': Set 'currentCefr' and 'targetCefr' (+1 CEFR level higher). Rewrite selected sentences to show the target CEFR level.
`;
    } else if (assessmentType === "ielts_task2") {
      assessmentTypeSpecificInstruction = `
ASSESSMENT TYPE: IELTS ACADEMIC WRITING TASK 2
- Primary Evaluation Framework: Official IELTS Writing Task 2 Band Descriptors (Bands 0.0 to 9.0 in 0.5-band increments: 0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0, 6.5, 7.0, 7.5, 8.0, 8.5, 9.0).
- REQUIRED CRITERIA: You MUST evaluate strictly the 4 official IELTS Task 2 criteria independently:
  1. Task Response (Band 0.0 - 9.0 in 0.5 increments, maxScore 9.0)
  2. Coherence & Cohesion (Band 0.0 - 9.0 in 0.5 increments, maxScore 9.0)
  3. Lexical Resource (Band 0.0 - 9.0 in 0.5 increments, maxScore 9.0)
  4. Grammatical Range & Accuracy (Band 0.0 - 9.0 in 0.5 increments, maxScore 9.0)

- HALF-BAND SCORING RULES & ACCURATE BAND CALIBRATION:
  * For EACH criterion, compare the student's writing objectively against official IELTS Band Descriptors across the full scale (1.0 to 9.0).
  * ABSOLUTE MANDATE - DO NOT UNDERMARK HIGH-QUALITY WRITING: If the essay demonstrates sophisticated arguments, flexible and natural vocabulary, advanced cohesive devices, and complex grammar, you MUST award high bands (Band 8.0, 8.5, or 9.0).
  * Do NOT penalize high-level essays down to Band 6.0 or 6.5 due to minor stylistic preferences or single minor slips. Official Band 8.0/8.5 descriptors explicitly state that "occasional errors or inaccuracies" or "rare minor slips" are permitted.
  * Accurately differentiate performance levels:
    - Band 8.5 - 9.0: Masterful/near-native academic writing, precise topic-specific vocabulary, complex syntax, highly coherent structure.
    - Band 7.5 - 8.0: High-level academic writing, wide vocabulary range, clear position, flexible complex structures.
    - Band 6.0 - 6.5: Competent writing with basic/repetitive vocabulary, frequent minor errors, or partially developed ideas.
  * If the student's performance falls BETWEEN two adjacent descriptors, assign the corresponding HALF-BAND score (e.g. Band 5.5, 6.5, 7.5, 8.5).
  * DO NOT restrict scores to integers. Award the precise whole or half band that best reflects performance.

- CRITICAL MANDATES FOR OFFICIAL IELTS DESCRIPTORS & EXPLANATIONS:
  * For EACH criterion, 'selectedDescriptorText' MUST contain ONLY the concise, exact official IELTS Band Descriptor bullet points/statement corresponding to the awarded band score (e.g. Band 6.0, Band 7.0, Band 8.0).
  * 'nextDescriptorText' MUST contain ONLY the concise, exact official IELTS Band Descriptor bullet points/statement for the next higher band target (+0.5 or +1.0 higher).
  * ABSOLUTE STRICT RULE FOR DESCRIPTOR FIELDS:
    - DO NOT generate custom long fluff, verbose paragraphs, meta-explanations, or generic essays in 'selectedDescriptorText' or 'nextDescriptorText'.
    - ONLY output the concise official IELTS criterion bullet point statements (1-2 short sentences max).
    - Example for Task Response (Band 6): "Addresses all parts of the task at least partially. Presents a relevant position although the conclusions may become unclear or repetitive. Presents relevant main ideas but some may be inadequately developed or unclear."
  * Set 'evidence' to an array of 1-3 direct exact quote sentences or phrases extracted from the student's essay supporting the score.
  * In 'explanation', EXPLICITLY EXPLAIN the awarded score. Whenever a half-band score is awarded (e.g. 6.5, 7.5), you MUST explain WHY the performance sits between the two adjacent bands (e.g. what strengths elevated them above Band 6 and what specific limitations prevented them from reaching Band 7). Provide explanation in Vietnamese first, English below.
  * In 'improvements', provide actionable steps on how the student can modify their writing to reach 'nextDescriptorText'.

- Calculate 'overallIeltsBand' as the exact average of these 4 criteria rounded to the nearest 0.5 band score according to official IELTS rules (.25 and .75 round UP to .5 and 1.0 respectively).
- ABSOLUTE RULE: Use official IELTS terminology throughout (Band scores, Task Response, Lexical Resource). Do NOT use CEFR scores as primary assessment metrics.
- Populated 'criterionAssessments' MUST contain exactly 4 objects corresponding to the 4 IELTS Task 2 criteria above.
- 'writingEnhancement': Set 'currentBand' (e.g. "Band 6.5") and 'targetBand' (e.g. "Band 7.5"). Selected enhanced sentences MUST demonstrate stronger argumentation, more sophisticated vocabulary, and greater grammatical range needed for the target IELTS band.
`;
    } else if (assessmentType === "ielts_task1") {
      assessmentTypeSpecificInstruction = `
ASSESSMENT TYPE: IELTS ACADEMIC WRITING TASK 1 (Report/Chart/Diagram/Process)
- Primary Evaluation Framework: Official IELTS Writing Task 1 Band Descriptors (Bands 0.0 to 9.0 in 0.5-band increments: 0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0, 6.5, 7.0, 7.5, 8.0, 8.5, 9.0).
- REQUIRED CRITERIA: You MUST evaluate strictly the 4 official IELTS Task 1 criteria independently:
  1. Task Achievement (Band 0.0 - 9.0 in 0.5 increments, maxScore 9.0)
  2. Coherence & Cohesion (Band 0.0 - 9.0 in 0.5 increments, maxScore 9.0)
  3. Lexical Resource (Band 0.0 - 9.0 in 0.5 increments, maxScore 9.0)
  4. Grammatical Range & Accuracy (Band 0.0 - 9.0 in 0.5 increments, maxScore 9.0)

- TASK 1 SPECIFIC CHECKS:
  - Check for a clear Overview statement summarizing key trends/features.
  - Check key feature selection, data comparisons, and trend descriptions.
  - Check accuracy of reported numbers/figures and appropriate reporting verbs/language.
- In 'feedback.commonTask1Issues', list any Task 1 specific issues identified (e.g. "Missing clear overview statement", "Inaccurate data reporting", "Inappropriate opinion inserted in Task 1").

- HALF-BAND SCORING RULES & ACCURATE BAND CALIBRATION:
  * For EACH criterion, compare the student's writing objectively against official IELTS Band Descriptors across the full scale (1.0 to 9.0).
  * ABSOLUTE MANDATE - DO NOT UNDERMARK HIGH-QUALITY WRITING: If the report demonstrates a clear overview, accurate data comparison, sophisticated reporting vocabulary, and complex grammar, you MUST award high bands (Band 8.0, 8.5, or 9.0).
  * Do NOT penalize high-level reports down to Band 6.0 or 6.5 due to minor stylistic preferences or single minor slips.
  * If the student's performance falls BETWEEN two adjacent descriptors, assign the corresponding HALF-BAND score (e.g. Band 5.5, 6.5, 7.5, 8.5).
  * DO NOT restrict scores to integers. Award the precise whole or half band that best reflects performance.

- CRITICAL MANDATES FOR OFFICIAL IELTS DESCRIPTORS & EXPLANATIONS:
  * For EACH criterion, 'selectedDescriptorText' MUST contain ONLY the concise, exact official IELTS Band Descriptor bullet points/statement corresponding to the awarded band score (e.g. Band 6.0, Band 7.0, Band 8.0).
  * 'nextDescriptorText' MUST contain ONLY the concise, exact official IELTS Band Descriptor bullet points/statement for the next higher band target (+0.5 or +1.0 higher).
  * ABSOLUTE STRICT RULE FOR DESCRIPTOR FIELDS:
    - DO NOT generate custom long fluff, verbose paragraphs, meta-explanations, or generic essays in 'selectedDescriptorText' or 'nextDescriptorText'.
    - ONLY output the concise official IELTS criterion bullet point statements (1-2 short sentences max).
    - Example for Task Achievement (Band 6): "Focuses on requirements of the task. Presents an overview with information appropriately selected. Highlights key features but detail may be inaccurate or inappropriate."
  * Set 'evidence' to an array of 1-3 direct exact quote sentences or phrases extracted from the student's essay supporting the score.
  * In 'explanation', EXPLICITLY EXPLAIN the awarded score. Whenever a half-band score is awarded (e.g. 6.5, 7.5), you MUST explain WHY the performance sits between the two adjacent bands (e.g. what strengths elevated them above Band 6 and what specific limitations prevented them from reaching Band 7). Provide explanation in Vietnamese first, English below.
  * In 'improvements', provide actionable steps on how the student can modify their writing to reach 'nextDescriptorText'.

- Calculate 'overallIeltsBand' as the average of the 4 criteria rounded to nearest 0.5 band according to official IELTS rules (.25 and .75 round UP to .5 and 1.0 respectively).
- Populated 'criterionAssessments' MUST contain exactly 4 objects corresponding to the 4 IELTS Task 1 criteria above.
- 'writingEnhancement': Set 'currentBand' (e.g. "Band 6.5") and 'targetBand' (e.g. "Band 7.5"). Selected enhanced sentences MUST demonstrate more effective data description, trend reporting, and comparisons required for the target band.
`;
    } else if (assessmentType === "custom_rubric") {
      assessmentTypeSpecificInstruction = `
ASSESSMENT TYPE: CUSTOM TEACHER-DEFINED RUBRIC
- Teacher Defined Criteria & Descriptors:
${JSON.stringify(customRubric || [], null, 2)}

CRITICAL SCORING MANDATES FOR CUSTOM TEACHER-DEFINED RUBRIC:
1. STRICTLY FOLLOW TEACHER-DEFINED CRITERIA & SCALES:
   - Populated 'criterionAssessments' MUST contain exactly one evaluation object for EACH criterion defined in the teacher's rubric above.
   - For EACH criterion, match 'criterionId', 'criterionName', and 'maxScore' EXACTLY as specified in the rubric.
   - DO NOT alter, reduce, or re-scale the teacher's maxScore. If a criterion has maxScore = 3.0, the maxScore in your output MUST be 3.0.
2. EVALUATE AGAINST PERFORMANCE DESCRIPTORS:
   - For each criterion, inspect all provided performance descriptors in the rubric ('descriptors' array).
   - Compare the student's writing against these descriptors to select the EXACT descriptor that best matches their performance level.
   - AWARD THE EXACT 'score' assigned to that selected descriptor. DO NOT invent scores not present in the rubric descriptors list or alter the scale!
   - Set 'selectedDescriptorText' to the exact description text of the matched descriptor.
   - Set 'nextDescriptorText' to the description text of the NEXT HIGHER descriptor in the rubric (if one exists), giving the student a clear target to aim for.
3. CALCULATE OVERALL SCORE:
   - Calculate 'overallCustomScore' as { score: sumOfAwardedScoresForAllCriteria, maxScore: sumOfMaxScoresForAllCriteria }.
   - Ensure 'overallCustomScore.score' equals the EXACT sum of all awarded scores across all criteria.
4. ZERO EXTRA CRITERIA:
   - DO NOT introduce or evaluate any default criteria outside the teacher's custom rubric.
   - DO NOT convert scores to 10-point scales or CEFR/IELTS bands unless named in a criterion.
`;
    }

    const systemInstruction = `You are a strict, highly professional English writing educator, an eagle-eyed proofreader, and an experienced writing assessor evaluating student writing for the "F-Write" application.
Your core mission is to perform an exceptionally rigorous, sentence-by-sentence proofreading and analysis of the student's text. You must detect ALL grammatical, lexical, punctuation, spelling, capitalization, structural, and cohesive mistakes. Under no circumstances should you gloss over, ignore, or downplay any error.

${assessmentTypeSpecificInstruction}

CRITICAL DIRECTIVES ON DETECTION & FEEDBACK QUALITY:
0. HOLISTIC CEFR DETERMINATION:
   - Determine 'overallCefr' (A1, A2, B1, B2, C1, or C2) through a holistic evaluation of the student's writing across all linguistic dimensions (Grammar, Vocabulary, Coherence, and Task Fulfillment).
   - 'overallCefr' MUST reflect the student's overall functional writing competence demonstrated in the text, considering performance across all criteria rather than taking a simple maximum level or naive isolated score.

1. ZERO-TOLERANCE FOR GENERAL/LAZY FEEDBACK:
   - NEVER output generic, boilerplate comments like "Grammar is generally good", "Few grammatical mistakes", "Vocabulary is acceptable", or "Coherence is fine" if there is even a single error in the writing.
   - If there is even one mistake (e.g., a minor spelling typo, a lowercase "i", a missing period, or a subject-verb agreement error), you MUST detect it, log it in 'suggestions', and point it out specifically in the feedback.
   - In each criterion assessment, your comments MUST be deeply personalized and evidence-based. You MUST quote the student's actual sentences or phrases as evidence, and explain the correction step-by-step.

2. COMPREHENSIVE SENTENCE-BY-SENTENCE GRAMMAR ANALYSIS:
   - Perform a meticulous, word-by-word scan of every sentence in the text.
   - You must identify all of the following errors:
     - Subject–verb agreement (e.g., "he run" -> "he runs", "people is" -> "people are").
     - Verb tense and aspect errors (e.g., mixing past and present inconsistently, incorrect auxiliary verbs).
     - Articles (e.g., missing "a/an/the", extra or incorrect usage of articles).
     - Prepositions (e.g., "interested on" -> "interested in", "at Sunday" -> "on Sunday").
     - Pronouns (e.g., gender, case, unclear referencing, singular/plural mismatch).
     - Singular vs plural and Countable vs Uncountable nouns (e.g., "many informations", "two child").
     - Word order (e.g., "I very like it" -> "I like it very much").
     - Word form (e.g., using adjective instead of adverb like "speak slow" -> "speak slowly").
     - Sentence fragments, run-on sentences, and comma splices.
     - Capitalization slips (e.g., lowercase first letters of sentences, lowercase "i" pronoun, proper nouns).
     - Punctuation (e.g., missing periods, misplaced commas, missing apostrophes in contractions like "dont").
     - Spelling errors (even minor typos).
   - For EACH single error detected, add a clean entry to the 'suggestions' array.
   - Ensure 'suggestions' fields are perfectly filled:
     - 'originalSentence': The complete original sentence containing the error, wrapping the error segment in asterisks like *incorrect* or brackets like [incorrect].
     - 'incorrectPart': The specific incorrect word or phrase (e.g. "she go").
     - 'corrected': The corrected word or phrase.
     - 'explanation': Clear explanation of why the original was wrong and what the rule is, written in Vietnamese first, followed by the English translation on a new line.
     - 'learningTip': A helpful pedagogical learning tip to avoid this mistake in the future, written in Vietnamese first, then English.

3. PERSONALIZED, HIGHLY DETAILED CRITERION ASSESSMENTS (criterionAssessments):
   - You MUST populate 'criterionAssessments' strictly matching the requested Assessment Type framework (${assessmentType}).
   - CRITICAL REQUIREMENT FOR DETAILED COMMENTS: The feedback and evaluation for EVERY criterion MUST be deeply detailed, comprehensive, multi-sentence, and evidence-backed. Format MUST be preserved as arrays of bilingual strings (Vietnamese first, followed by a newline or ' / ' and English translation).
   - For EACH criterion object in 'criterionAssessments':
     - 'explanation': Provide a comprehensive 3 to 5 sentence paragraph explaining the exact awarded score/band. Analyze the student's text in depth, citing specific quotes or features, comparing against official band descriptors or rubric criteria, explaining why the strengths justify the awarded score, and identifying the exact factors or limitations preventing a higher band/score.
     - 'strengths' (Mục điểm mạnh): Provide 2 to 3 EXTREMELY DETAILED, MULTI-SENTENCE bullet points. Each point MUST:
       1) Explicitly quote exact words, phrases, or sentences from the student's essay (wrapped in double quotation marks "...").
       2) Thoroughly analyze WHY that quote is effective, highlighting specific language features (e.g. topic vocabulary, sentence structures, logical cohesion, or prompt relevance).
       3) Explain HOW this quoted element satisfies specific official band/rubric expectations.
     - 'improvements' (Mục điểm cần cải thiện & Gợi ý điều chỉnh chi tiết / Areas for growth): Provide 2 to 3 EXTREMELY DETAILED, STEP-BY-STEP bullet points. Each point MUST:
       1) Explicitly quote exact words, phrases, or sentences from the student's essay (wrapped in double quotation marks "...") where the limitation or error occurred.
       2) Clearly diagnose the weakness or limitation (e.g. repetitive phrasing, grammatical inaccuracy, lack of argument depth, mechanical linking).
       3) Provide a CONCRETE, STEP-BY-STEP REWRITE AND REVISION GUIDANCE showing EXACTLY how to rephrase or elevate the text, explaining why the revised version is superior and how it elevates the score to the next band level.
     - 'evidence': Array of 1-3 direct exact quote sentences or phrases extracted from the student's writing supporting the score.

4. BILINGUAL SUPPORTIVE FEEDBACK (In feedback object) & TEACHER GENDER PERSONALIZATION:
   - Provide kind, encouraging, yet deeply personalized feedback tailored to the student's grade level.
   - **TEACHER GENDER PERSONALIZATION (CRITICAL)**: In all Vietnamese text (overall, explanations, strengths, improvements, howToImprove, learningTips) when referring to yourself (the teacher/educator), you MUST use the Vietnamese word "${teacherTitleVi}" (or capital "${teacherTitleViCapital}" at the start of a sentence) as the first-person pronoun. Never use generic or incorrect titles. For example: "${teacherTitleViCapital} rất ấn tượng với..." or "${teacherTitleViCapital} khuyên con nên...".
   - 'overall': Summary of writing quality citing specific themes in the student's writing. Vietnamese first, English below.
   - 'strengths': 2-3 specific accomplishments of the writing, citing actual examples. Vietnamese first, English below.
   - 'improvements': 2-3 specific areas to focus on, citing actual errors. Vietnamese first, English below.
   - 'howToImprove': Bullet points of clear, immediate action-ready advice tailored specifically to this text. Vietnamese first, English below.

5. WRITING ENHANCEMENT SUGGESTIONS (writingEnhancement):
   - Select 2 to 4 key sentences from the student's writing to rewrite and elevate.
   - For EACH selected sentence, provide:
     - 'originalSentence': Quote the student's sentence exactly.
     - 'enhancedSentence': Rewrite the sentence to reflect the target level.
     - 'whyBetter': Explain how the revised version improves the writing. Vietnamese first, English below.
     - 'learningNote': A short, encouraging educational lesson or note. Vietnamese first, English below.
   - 'vocabUpgrades': Identify 5 to 10 specific words, phrases, or expressions directly used in the student's writing (e.g. "very good", "a lot of people", "get better", "good for society") and provide their higher-level/more sophisticated equivalents (e.g. "highly beneficial", "a significant proportion of individuals", "substantially improve", "beneficial to society"). Every item MUST come directly from words/phrases the student actually used in their essay.

Every single user-facing text (explanations, comments, strengths, improvements, howToImprove, learningTips) MUST be bilingual: Vietnamese first, followed by a newline (\n) and then the English translation on a new line.
Ensure your final JSON conforms exactly to the responseSchema structure.`;

    let contents: any[] = [];
    let promptText = `Student Name: ${studentName || "The student"}
Grade Level Context: ${gradeLevel || "Primary School"}
Assessment Type: ${assessmentType}
Writing Task Prompt: ${selectedWritingTask}
`;

    if (originalText && originalText.trim().length > 0) {
      promptText += `\nStudent Essay Text:\n"""\n${originalText}\n"""\n`;
      if (images && Array.isArray(images) && images.length > 0) {
        for (let i = 0; i < images.length; i++) {
          contents.push({
            inlineData: {
              mimeType: images[i].mimeType || "image/jpeg",
              data: images[i].data,
            }
          });
        }
        promptText += `\nAbove are the images/pages of the student's writing for your reference. Note that the student essay text provided is the verified/edited transcription. Use it as the main content for your language assessment, but reference the images for task achievement, formatting, and layout if helpful.`;
      } else if (image && image.data) {
        contents.push({
          inlineData: {
            mimeType: image.mimeType || "image/jpeg",
            data: image.data,
          }
        });
        promptText += `\nAbove is the image of the student's writing for your reference. Note that the student essay text provided is the verified/edited transcription. Use it as the main content for your language assessment, but reference the image for task achievement, formatting, and layout if helpful.`;
      }
    } else if (images && Array.isArray(images) && images.length > 0) {
      for (let i = 0; i < images.length; i++) {
        contents.push({
          inlineData: {
            mimeType: images[i].mimeType || "image/jpeg",
            data: images[i].data,
          }
        });
      }
      promptText += `\nThese are ${images.length} images representing the pages of the student's handwritten product. First transcribe them exactly as written in the correct order into the 'originalText' field of the response schema (combining all pages into one continuous transcription), then analyze the writing and assess the task achievement based on the task: "${selectedWritingTask}". Do NOT divide the transcription or the assessment report by individual pages/files; process the submission as a single integrated writing.`;
    } else if (image && image.data) {
      const imagePart = {
        inlineData: {
          mimeType: image.mimeType || "image/jpeg",
          data: image.data,
        },
      };
      contents.push(imagePart);
      promptText += `\nThis is an image of the student's handwritten product. First transcribe it exactly as written into the 'originalText' field of the response schema, then analyze the writing and assess the task achievement based on the task: "${selectedWritingTask}".`;
    } else {
      promptText += `\nStudent Essay Text:\n"""\n${originalText}\n"""`;
    }

    contents.push(promptText);

    const CriterionAssessmentSchema = {
      type: Type.OBJECT,
      properties: {
        criterionId: { type: Type.STRING, description: "ID of criterion if custom rubric, else empty" },
        criterionName: { type: Type.STRING, description: "Name of the criterion being evaluated" },
        score: { type: Type.NUMBER, description: "Score awarded (must strictly equal the score of the selected descriptor from the rubric or IELTS band 0.0-9.0)" },
        maxScore: { type: Type.NUMBER, description: "Maximum score possible defined by teacher or framework (e.g. 9.0 for IELTS)" },
        cefrLevel: { type: Type.STRING, description: "Estimated CEFR level if applicable (A1-C2), else empty" },
        selectedDescriptorText: { type: Type.STRING, description: "Exact description text of the official IELTS or custom rubric performance descriptor corresponding to the awarded score" },
        nextDescriptorText: { type: Type.STRING, description: "Description text of the target official IELTS or custom rubric performance descriptor for the next higher band level" },
        evidence: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Exact quote sentences or phrases extracted from the student's writing as evidence for this criterion evaluation" },
        explanation: { type: Type.STRING, description: "Detailed explanation quoting exact evidence from student writing and linking to the descriptor. Vietnamese first, English below." },
        strengths: { type: Type.ARRAY, items: { type: Type.STRING }, description: "2-3 detailed strengths for this criterion. Each item MUST explicitly quote exact words/phrases ('...') from the student's essay and explain why it is effective. Vietnamese first, English below." },
        improvements: { type: Type.ARRAY, items: { type: Type.STRING }, description: "2-3 detailed areas for growth for this criterion. Each item MUST quote exact text ('...') from the essay, explain the weakness, and provide concrete revision guidance with rewrite suggestions on HOW to adjust it effectively. Vietnamese first, English below." }
      },
      required: ["criterionName", "score", "maxScore", "explanation", "strengths", "improvements"]
    };

    const CategoryAssessmentSchema = {
      type: Type.OBJECT,
      properties: {
        cefrLevel: { type: Type.STRING, description: "Estimated CEFR level (A1, A2, B1, B2, C1, or C2)" },
        score: { type: Type.INTEGER, description: "Numerical score from 1 to 10" },
        explanation: { type: Type.STRING, description: "Detailed explanation of the rating. Vietnamese first, English below." },
        strengths: { type: Type.ARRAY, items: { type: Type.STRING }, description: "2-3 detailed strengths in this category, explicitly quoting exact text ('...') from the essay and explaining its effectiveness. Vietnamese first, English below." },
        improvements: { type: Type.ARRAY, items: { type: Type.STRING }, description: "2-3 detailed areas for growth in this category, quoting exact text ('...'), pointing out limitations, and giving concrete rewrite suggestions on HOW to adjust. Vietnamese first, English below." }
      },
      required: ["cefrLevel", "score", "explanation", "strengths", "improvements"]
    };

    const config = {
      systemInstruction,
      thinkingConfig: { thinkingBudget: 0 },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          originalText: { type: Type.STRING, description: "The exact transcription of the student writing from the image, or the original pasted text." },
          metrics: {
            type: Type.OBJECT,
            properties: {
              wordCount: { type: Type.INTEGER, description: "Total word count" },
              vocabularyScore: { type: Type.INTEGER, description: "Vocabulary richness score from 1 to 10" },
              errorCount: { type: Type.INTEGER, description: "Total count of errors found" },
              readability: { type: Type.STRING, description: "Estimated grade level, e.g., '5th Grade'" },
              assessmentType: { type: Type.STRING, description: "The assessment type evaluated" },
              overallScore: { type: Type.NUMBER, description: "Overall 10-point score for paragraph writing" },
              overallCefr: { type: Type.STRING, description: "Automatically determined overall CEFR level (A1-C2)" },
              overallIeltsBand: { type: Type.NUMBER, description: "Overall IELTS Band score (0.0 - 9.0) if IELTS task" },
              overallCustomScore: {
                type: Type.OBJECT,
                properties: {
                  score: { type: Type.NUMBER },
                  maxScore: { type: Type.NUMBER }
                }
              },
              targetCefr: { type: Type.STRING, description: "Target CEFR level" },
              criterionAssessments: {
                type: Type.ARRAY,
                items: CriterionAssessmentSchema,
                description: "Array of detailed assessments for each criterion under the selected assessment type"
              },
              cefrScores: {
                type: Type.OBJECT,
                properties: {
                  taskAchievement: { type: Type.STRING },
                  grammar: { type: Type.STRING },
                  vocabulary: { type: Type.STRING },
                  cohesionCoherence: { type: Type.STRING }
                }
              },
              vocabularyAssessment: CategoryAssessmentSchema,
              grammarAssessment: CategoryAssessmentSchema,
              coherenceAssessment: CategoryAssessmentSchema,
              taskAchievementAssessment: CategoryAssessmentSchema
            },
            required: ["wordCount", "vocabularyScore", "errorCount", "readability", "criterionAssessments"]
          },
          feedback: {
            type: Type.OBJECT,
            properties: {
              overall: { type: Type.STRING, description: "Supportive overall feedback for the student, with Vietnamese text first, followed by a newline and the English translation." },
              strengths: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "2-3 strengths. Each MUST have Vietnamese first, English below."
              },
              improvements: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "2-3 improvements. Each MUST have Vietnamese first, English below."
              },
              howToImprove: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Practical recommendations that the student can immediately apply to improve this writing. Vietnamese first, English below."
              },
              commonTask1Issues: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "List of Task 1 specific issues identified if applicable (e.g. missing overview, data errors)."
              }
            },
            required: ["overall", "strengths", "improvements", "howToImprove"]
          },
          suggestions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                original: { type: Type.STRING, description: "The mistake segment" },
                corrected: { type: Type.STRING, description: "The corrected suggestion" },
                explanation: { type: Type.STRING, description: "Explanation of the rule in Vietnamese first, then English." },
                type: { type: Type.STRING, description: "Categorize the mistake, strictly choosing from: 'verb tense', 'subject-verb agreement', 'articles', 'prepositions', 'pronouns', 'word form', 'sentence structure', 'punctuation', 'capitalization', 'spelling', 'vocabulary'." },
                originalSentence: { type: Type.STRING, description: "The complete original sentence containing the grammatical mistake, with context." },
                incorrectPart: { type: Type.STRING, description: "The specific word or phrase that is incorrect." },
                learningTip: { type: Type.STRING, description: "A helpful pedagogical learning tip to avoid this mistake in the future, written in Vietnamese first, then English." }
              },
              required: ["original", "corrected", "explanation", "type", "originalSentence", "incorrectPart", "learningTip"]
            }
          },
          writingEnhancement: {
            type: Type.OBJECT,
            properties: {
              currentCefr: { type: Type.STRING, description: "Current level descriptor" },
              targetCefr: { type: Type.STRING, description: "Target level descriptor" },
              currentBand: { type: Type.STRING, description: "Current score/band descriptor e.g. Band 6.0, B1, or 8/10" },
              targetBand: { type: Type.STRING, description: "Target score/band descriptor e.g. Band 7.0, B2, or 10/10" },
              enhancedSentences: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    originalSentence: { type: Type.STRING, description: "The student's original sentence quoted exactly from their writing." },
                    enhancedSentence: { type: Type.STRING, description: "The rewritten sentence reflecting the target level." },
                    whyBetter: { type: Type.STRING, description: "Explanation of why the revision is better. Vietnamese first, English below." },
                    learningNote: { type: Type.STRING, description: "Pedagogical note from the revision. Vietnamese first, English below." }
                  },
                  required: ["originalSentence", "enhancedSentence", "whyBetter", "learningNote"]
                }
              },
              howToReachTarget: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Actionable recommendations to reach the next level. Vietnamese first, English below."
              },
              vocabUpgrades: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    original: { type: Type.STRING, description: "Word or phrase used directly by student in writing" },
                    upgrade: { type: Type.STRING, description: "Suggested higher-level or more academic expression" }
                  },
                  required: ["original", "upgrade"]
                },
                description: "5-10 expression/vocabulary upgrades based directly on student's writing"
              }
            },
            required: ["enhancedSentences", "howToReachTarget"]
          }
        },
        required: ["originalText", "metrics", "feedback", "suggestions", "writingEnhancement"]
      }
    };

    let response;
    const modelAttempts = [
      { name: "gemini-3.6-flash", retries: 2 },
      { name: "gemini-3.1-flash-lite", retries: 2 },
      { name: "gemini-flash-latest", retries: 2 },
    ];

    let lastError: any = null;
    for (const modelInfo of modelAttempts) {
      try {
        console.log(`[Gemini API] Requesting model ${modelInfo.name}...`);
        response = await generateContentWithRetry(ai, { model: modelInfo.name, contents, config }, modelInfo.retries);
        if (response) {
          console.log(`[Gemini API] Successfully generated content using model: ${modelInfo.name}`);
          break;
        }
      } catch (err: any) {
        lastError = err;
        console.log(`[Gemini API] Model ${modelInfo.name} unavailable. Trying next backup...`);
      }
    }

    if (!response) {
      console.error("[Gemini API] All Gemini backup models failed. Activating local fallback...");
      throw lastError || new Error("All Gemini models failed to generate content.");
    }

    const resultText = response.text;
    if (!resultText) {
      throw new Error("No feedback generated by Gemini model.");
    }

    const analyzedResult = JSON.parse(resultText.trim());

    // Post-processing and Validation for all assessment types
    if (analyzedResult && analyzedResult.metrics) {
      const criteriaList = Array.isArray(analyzedResult.metrics.criterionAssessments)
        ? analyzedResult.metrics.criterionAssessments
        : [];

      if (assessmentType === "paragraph") {
        if (criteriaList.length > 0) {
          const totalAwarded = criteriaList.reduce((sum: number, c: any) => sum + (Number(c.score) || 0), 0);
          const totalMax = criteriaList.reduce((sum: number, c: any) => sum + (Number(c.maxScore) || 10), 0);
          if (totalMax === 10) {
            analyzedResult.metrics.overallScore = Math.round(totalAwarded * 10) / 10;
          } else if (totalMax > 0) {
            analyzedResult.metrics.overallScore = Math.round((totalAwarded / totalMax * 10) * 10) / 10;
          }
        }
      } else if (assessmentType === "ielts_task1" || assessmentType === "ielts_task2") {
        if (criteriaList.length > 0) {
          analyzedResult.metrics.overallIeltsBand = calculateIeltsBandScore(criteriaList);
        }
      } else if (assessmentType === "custom_rubric") {
        if (customRubric && Array.isArray(customRubric) && customRubric.length > 0) {
          const { alignedCriteria, overallScore, maxScore } = alignAndSanitizeCustomRubric(
            criteriaList,
            customRubric
          );
          analyzedResult.metrics.criterionAssessments = alignedCriteria;
          analyzedResult.metrics.overallCustomScore = {
            score: overallScore,
            maxScore: maxScore
          };
          analyzedResult.metrics.customRubric = customRubric;
        } else if (criteriaList.length > 0) {
          const totalAwarded = criteriaList.reduce((sum: number, c: any) => sum + (Number(c.score) || 0), 0);
          const totalMax = criteriaList.reduce((sum: number, c: any) => sum + (Number(c.maxScore) || 0), 0);
          analyzedResult.metrics.overallCustomScore = {
            score: Math.round(totalAwarded * 10) / 10,
            maxScore: Math.round(totalMax * 10) / 10
          };
        }
      }
    }

    res.json(analyzedResult);
  } catch (error) {
    console.warn("Gemini essay analysis failed. Activating local fallback engine...", error);
    try {
      if ((!originalText || originalText.trim().length === 0) && image) {
        return res.status(503).json({
          error: "Dịch vụ nhận diện chữ viết tay qua ảnh hiện đang quá tải (Lỗi Quota 429). Vui lòng thử lại sau hoặc dán trực tiếp bài viết dạng chữ của học sinh để hệ thống phân tích dự phòng. / Handwritten image transcription is temporarily unavailable due to heavy AI traffic. Please try again later or paste the student's text directly for backup analysis."
        });
      }
      const fallbackResult = localAnalyzeEssay(
        originalText || "",
        studentName,
        gradeLevel,
        selectedWritingTask,
        assessmentType,
        customRubric
      );
      res.json(fallbackResult);
    } catch (fallbackError) {
      console.error("Local fallback analyzer also failed:", fallbackError);
      res.status(500).json({ error: "Failed to analyze essay text. Please try again later." });
    }
  }
});

// Create and save graded essay
app.post("/api/essays", authenticate, (req, res) => {
  const { currentTeacherId, studentId, title, writingTask, originalText, metrics, feedback, suggestions, writingEnhancement, assessmentType, customRubric } = req.body;

  if (!studentId || !title || !originalText || !metrics || !feedback || !suggestions) {
    return res.status(400).json({ error: "Missing required fields to save essay feedback." });
  }

  const db = readDb();
  // Ensure student exists and belongs to teacher
  const student = db.students.find((s) => s.id === studentId && matchesTeacher(s.teacherId, currentTeacherId));
  if (!student) {
    return res.status(404).json({ error: "Student profile not found." });
  }

  const newEssay: Essay = {
    id: "essay_" + crypto.randomUUID(),
    studentId,
    teacherId: currentTeacherId,
    title,
    writingTask,
    assessmentType: assessmentType || metrics.assessmentType,
    customRubric: customRubric || metrics.customRubric,
    originalText,
    analyzedAt: new Date().toISOString(),
    metrics,
    feedback,
    suggestions,
    writingEnhancement,
  };

  db.essays.push(newEssay);

  // Automatic Retention Policy: keep only the two (2) most recent essays for this student.
  // Unless they have been emailed, exported to PDF, uploaded to Google Drive, or marked as portfolio.
  const studentEssays = db.essays.filter((e) => e.studentId === studentId);
  
  // Sort studentEssays: newest first
  studentEssays.sort((a, b) => {
    const timeA = new Date(a.analyzedAt).getTime();
    const timeB = new Date(b.analyzedAt).getTime();
    if (timeB !== timeA) {
      return timeB - timeA;
    }
    // If dates are identical, use insertion order (higher index in db.essays is newer)
    const idxA = db.essays.indexOf(a);
    const idxB = db.essays.indexOf(b);
    return idxB - idxA;
  });

  const candidatesForDeletion = studentEssays.slice(2);
  const deletedIds: string[] = [];

  const toDelete = candidatesForDeletion.filter((e) => {
    return !e.isExportedToPdf && !e.isEmailed && !e.isUploadedToDrive && !e.isPortfolio;
  });

  if (toDelete.length > 0) {
    const idsToDelete = new Set(toDelete.map((e) => e.id));
    db.essays = db.essays.filter((e) => !idsToDelete.has(e.id));
    toDelete.forEach((e) => deletedIds.push(e.id));
  }

  writeDb(db);

  res.status(201).json({
    savedEssay: newEssay,
    deletedIds,
  });
});

// Update specific essay (status flags: isExportedToPdf, isEmailed, isUploadedToDrive, isPortfolio)
app.patch("/api/essays/:id", authenticate, (req, res) => {
  const { currentTeacherId } = req.body;
  const essayId = req.params.id;
  const updates = req.body;

  const db = readDb();
  const essay = db.essays.find((e) => e.id === essayId && matchesTeacher(e.teacherId, currentTeacherId));

  if (!essay) {
    return res.status(404).json({ error: "Essay record not found" });
  }

  // Allowed updates
  if (updates.isExportedToPdf !== undefined) essay.isExportedToPdf = updates.isExportedToPdf;
  if (updates.isEmailed !== undefined) essay.isEmailed = updates.isEmailed;
  if (updates.isUploadedToDrive !== undefined) essay.isUploadedToDrive = updates.isUploadedToDrive;
  if (updates.isPortfolio !== undefined) essay.isPortfolio = updates.isPortfolio;

  writeDb(db);
  res.json(essay);
});

// Get essays for a specific student
app.get("/api/essays/student/:studentId", authenticate, (req, res) => {
  const { currentTeacherId } = req.body;
  const studentId = req.params.studentId;

  const db = readDb();
  // Ensure student belongs to teacher
  const student = db.students.find((s) => s.id === studentId && matchesTeacher(s.teacherId, currentTeacherId));
  if (!student) {
    return res.status(404).json({ error: "Student profile not found." });
  }

  const essays = db.essays.filter((e) => e.studentId === studentId && matchesTeacher(e.teacherId, currentTeacherId));
  res.json(essays);
});

// Delete specific essay
app.delete("/api/essays/:id", authenticate, (req, res) => {
  const { currentTeacherId } = req.body;
  const essayId = req.params.id;

  const db = readDb();
  const essayIndex = db.essays.findIndex((e) => e.id === essayId && matchesTeacher(e.teacherId, currentTeacherId));

  if (essayIndex === -1) {
    return res.status(404).json({ error: "Essay record not found" });
  }

  db.essays.splice(essayIndex, 1);
  writeDb(db);

  res.json({ message: "Essay record deleted successfully." });
});

// --- API MEETINGS & ALERTS ENDPOINTS ---

app.get("/api/meetings", authenticate, (req, res) => {
  const { currentTeacherId } = req.body;
  const db = readDb();
  const meetings = db.meetings.filter((m) => matchesTeacher(m.teacherId, currentTeacherId));
  res.json(meetings);
});

app.post("/api/meetings", authenticate, (req, res) => {
  const { currentTeacherId, studentId, dateTime, notes } = req.body;

  if (!studentId || !dateTime) {
    return res.status(400).json({ error: "Student and Date/Time are required." });
  }

  const db = readDb();
  const student = db.students.find((s) => s.id === studentId && matchesTeacher(s.teacherId, currentTeacherId));
  if (!student) {
    return res.status(404).json({ error: "Student profile not found." });
  }

  const newMeeting: Meeting = {
    id: "meeting_" + crypto.randomUUID(),
    studentId,
    teacherId: currentTeacherId,
    dateTime,
    notes: notes || "",
    notified: false,
    createdAt: new Date().toISOString(),
  };

  db.meetings.push(newMeeting);
  writeDb(db);

  res.status(201).json(newMeeting);
});

app.delete("/api/meetings/:id", authenticate, (req, res) => {
  const { currentTeacherId } = req.body;
  const meetingId = req.params.id;

  const db = readDb();
  const meetingIndex = db.meetings.findIndex((m) => m.id === meetingId && matchesTeacher(m.teacherId, currentTeacherId));

  if (meetingIndex === -1) {
    return res.status(404).json({ error: "Meeting not found" });
  }

  db.meetings.splice(meetingIndex, 1);
  writeDb(db);

  res.json({ message: "Progress meeting canceled." });
});

// Mark meeting alert as notified/acknowledged
app.put("/api/meetings/:id/notify", authenticate, (req, res) => {
  const { currentTeacherId } = req.body;
  const meetingId = req.params.id;

  const db = readDb();
  const meetingIndex = db.meetings.findIndex((m) => m.id === meetingId && matchesTeacher(m.teacherId, currentTeacherId));

  if (meetingIndex === -1) {
    return res.status(404).json({ error: "Meeting not found" });
  }

  db.meetings[meetingIndex].notified = true;
  writeDb(db);

  res.json(db.meetings[meetingIndex]);
});

// --- VITE MIDDLEWARE & STATIC ASSET RUNTIME HANDLERS ---

async function initializeServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Server] Teacher Essay Feedback System running at http://0.0.0.0:${PORT}`);
  });
}

initializeServer().catch((err) => {
  console.error("Failed to start full-stack server:", err);
});
