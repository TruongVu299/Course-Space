# Course Learning Platform — Phân tích & Yêu cầu dự án

---

## 1. Tổng quan dự án

Website cá nhân giúp quản lý và học các khóa học video được lưu trữ trên Google Drive. Chỉ dành cho 1 người dùng (owner).

**Mục tiêu:**
- Xem video khóa học trực tiếp từ Google Drive
- Theo dõi tiến trình học từng bài, từng khóa
- Đọc transcript (phụ đề `.srt`) song song với video
- Quản lý nội dung khóa học qua trang Admin

---

## 2. Stack công nghệ

| Layer | Công nghệ | Ghi chú |
|---|---|---|
| Frontend | HTML5 + CSS3 + Bootstrap 5 | Không dùng framework JS |
| Logic | Vanilla JavaScript (ES6+) | Module pattern |
| Database | Firebase Firestore | Lưu metadata + tiến trình |
| Auth | Firebase Authentication | Google Sign-In |
| Video | Google Drive iframe embed | File `.mp4` public link |
| Subtitle | Fetch + parse `.srt` | File public trên Drive |
| Drive API | Google Drive API v3 | API Key, không cần OAuth |
| Deploy | Firebase Hosting | Free tier |

---

## 3. Cấu trúc thư mục Google Drive

```
Course_Library/
└── {Tên khóa học}/                    ← Folder khóa học (ID dùng để scan)
    ├── 01 - {Tên section}/            ← Folder section
    │   ├── 001 {Tên bài}.mp4          ← Video bài học
    │   ├── 001 {Tên bài}_en.srt       ← Phụ đề tiếng Anh
    │   ├── 001 {Tên bài}_vi.srt       ← Phụ đề tiếng Việt
    │   ├── 001_{Tên bài}_vi-en.srt    ← Phụ đề song ngữ (bổ sung sau)
    │   ├── 001 {Tên bài}.pdf          ← Tài liệu đính kèm (nếu có)
    │   ├── 001 {Tên bài}.html         ← Tài liệu HTML (nếu có)
    │   └── ...
    └── 02 - {Tên section}/
        └── ...
```

**Quy tắc đặt tên file (quan trọng để parse):**
- Prefix số thứ tự 3 chữ số: `001`, `002`, ...
- Video: không có suffix → `001 Lesson name.mp4`
- Phụ đề EN: suffix `_en` → `001 Lesson name_en.srt`
- Phụ đề VI: suffix `_vi` → `001 Lesson name_vi.srt`
- Phụ đề VI-EN: suffix `_vi-en` → `001 Lesson name_vi-en.srt`
- Tài liệu: cùng prefix → `001 Lesson name.pdf` hoặc `.html`

---

## 4. Cấu trúc dữ liệu Firestore

```
firestore/
│
├── courses/
│   └── {courseId}/
│       ├── title: string
│       ├── description: string
│       ├── driveFolderId: string        ← ID folder gốc trên Drive
│       ├── thumbnail: string            ← Drive file ID ảnh bìa (optional)
│       ├── totalLessons: number
│       ├── createdAt: timestamp
│       └── updatedAt: timestamp
│
├── sections/
│   └── {sectionId}/
│       ├── courseId: string
│       ├── title: string
│       ├── order: number
│       ├── driveFolderId: string
│       └── totalLessons: number
│
├── lessons/
│   └── {lessonId}/
│       ├── courseId: string
│       ├── sectionId: string
│       ├── title: string
│       ├── order: number
│       ├── duration: number             ← giây (nhập tay hoặc để trống)
│       ├── videoFileId: string          ← Drive file ID .mp4
│       ├── srtEnId: string              ← Drive file ID _en.srt
│       ├── srtViId: string              ← Drive file ID _vi.srt
│       ├── srtViEnId: string            ← Drive file ID _vi-en.srt (optional)
│       ├── resources: Array<{           ← Tài liệu đính kèm
│       │     name: string,
│       │     fileId: string,
│       │     type: 'pdf'|'html'|'other'
│       │   }>
│       └── notes: string               ← Ghi chú admin
│
└── progress/
    └── {lessonId}/                      ← Flat, 1 user nên không cần userId
        ├── completed: boolean
        ├── completedAt: timestamp
        └── note: string                 ← Ghi chú người học
```

---

## 5. Danh sách trang (Pages)

### 5.1 `index.html` — Login
- Hiển thị nút **Đăng nhập với Google**
- Sau khi đăng nhập redirect sang `dashboard.html`
- Nếu đã đăng nhập → tự redirect

### 5.2 `dashboard.html` — Dashboard
- Hiển thị danh sách khóa học dạng card grid
- Mỗi card: thumbnail, tên khóa, progress bar (% hoàn thành), số bài đã học / tổng
- Click card → `course.html?id={courseId}`
- Header: avatar, tên user, nút logout

### 5.3 `course.html` — Chi tiết khóa học
- Breadcrumb: Dashboard → Tên khóa
- Thông tin khóa học (title, description, tổng số bài, % hoàn thành)
- Danh sách sections + lessons dạng accordion
- Mỗi lesson: icon ✓ (completed) / ▶ (current) / ○ (chưa học), tên bài, thời lượng
- Nút **Tiếp tục học** → nhảy đến bài học dở dang gần nhất
- Click lesson → `lesson.html?id={lessonId}`

### 5.4 `lesson.html` — Video Player (trang chính)

**Layout 2 cột:**

```
┌─────────────────────────┬────────────────────┐
│  [Header: khóa > bài]   │  progress bar       │
├─────────────────────────┼────────────────────┤
│                         │ [Bài học][Phụ đề]  │
│   iframe Google Drive   │────────────────────│
│   (video player)        │  Panel toggle:      │
│                         │  - Danh sách bài   │
├─────────────────────────│  - Transcript SRT  │
│ [Tổng quan][Ghi chú]    │                    │
│ [Tài nguyên]            │                    │
│ (tabs dưới video)       │                    │
├─────────────────────────│                    │
│ [← Prev] [✓ Hoàn thành] │                    │
│          [Next →]       │                    │
└─────────────────────────┴────────────────────┘
```

**Cột phải — Tab "Danh sách bài học":**
- Danh sách tất cả sections + lessons của khóa
- Highlight bài đang xem
- Icon ✓ / ▶ / ○ cho mỗi bài
- Click → chuyển sang bài đó

**Cột phải — Tab "Phụ đề":**
- 3 nút chọn ngôn ngữ: `EN` | `VI` | `VI-EN`
- Fetch file `.srt` tương ứng từ Drive
- Parse và hiển thị toàn bộ dạng scroll
- Format: `[00:01] Nội dung...`
- Highlight dòng đang phát (dựa trên thanh timestamp thủ công bên ngoài iframe)

**Tabs dưới video:**
- **Tổng quan**: mô tả bài học
- **Ghi chú**: textarea lưu vào Firestore (field `note` trong `progress`)
- **Tài nguyên**: danh sách file đính kèm (PDF, HTML) với link download/open

### 5.5 `admin.html` — Quản lý nội dung

**Gồm 2 phần chính:**

#### A. Scan & Import khóa học

1. Nhập **Drive Folder ID** của khóa học
2. Nhấn **"Quét thư mục"**
3. Hệ thống tự động:
   - Gọi Drive API → list subfolder (sections)
   - Với mỗi section → list files → group theo prefix số
   - Build cây preview: Course → Sections → Lessons + files đính kèm
4. Hiển thị **Preview Tree** để review trước khi import
5. Cho phép chỉnh sửa tên, thứ tự ngay trên preview
6. Nhấn **"Import vào Firestore"** → lưu toàn bộ

#### B. Quản lý nội dung hiện có

- Danh sách các khóa đã import
- Với mỗi khóa:
  - **Xem / Sửa** thông tin khóa (title, description, thumbnail)
  - **Thêm section** mới
  - **Reorder** sections (drag or up/down buttons)
- Với mỗi section:
  - **Sửa** tên section
  - **Thêm bài học** mới (nhập thủ công Drive file ID)
  - **Reorder** bài học
  - **Xóa** section (có confirm)
- Với mỗi bài học:
  - **Sửa** tên, thứ tự, duration
  - **Cập nhật** file IDs (video, srt, resources)
  - **Xóa** bài học (có confirm)
  - **Xem trước** video (mở lesson.html)

---

## 6. Cấu trúc file dự án

```
/
├── index.html
├── dashboard.html
├── course.html
├── lesson.html
├── admin.html
│
├── css/
│   └── main.css                  ← Style chung + override Bootstrap
│
└── js/
    ├── firebase-config.js        ← Firebase init (apiKey, projectId, ...)
    ├── auth.js                   ← Google Sign-In, auth guard
    ├── drive.js                  ← Gọi Drive API v3, fetch file content
    ├── srt-parser.js             ← Parse chuỗi .srt → Array<{time, text}>
    ├── progress.js               ← Read/write tiến trình Firestore
    ├── admin-scan.js             ← Logic scan folder, group files theo prefix
    └── lesson.js                 ← Logic trang lesson (load data, transcript, nav)
```

---

## 7. Các module JavaScript chi tiết

### `drive.js`
```javascript
// Các hàm cần implement:
getFileContent(fileId)          // Fetch text content của file (dùng cho .srt)
listFolderContents(folderId)    // List files/folders trong 1 folder
getFileMetadata(fileId)         // Lấy name, mimeType, size
buildDriveVideoUrl(fileId)      // Trả về URL embed iframe
buildDriveDownloadUrl(fileId)   // Trả về URL download trực tiếp
```

### `srt-parser.js`
```javascript
// Input: chuỗi raw .srt
// Output: Array<{ index, startTime, endTime, startSec, text }>
parseSRT(rawString)

// Format timestamp để hiển thị
formatTime(seconds)  // → "00:01"
```

### `admin-scan.js`
```javascript
// Scan folder → build cấu trúc course
scanCourseFolder(folderId)

// Group files trong 1 section theo prefix số
groupLessonFiles(files)
// → { "001": { video, srtEn, srtVi, srtViEn, resources[] }, ... }

// Import cấu trúc đã scan vào Firestore
importCourseToFirestore(courseTree)
```

### `progress.js`
```javascript
markLessonComplete(lessonId)
markLessonIncomplete(lessonId)
saveNote(lessonId, noteText)
getCourseProgress(courseId)     // → { completed, total, percent }
getLastWatchedLesson(courseId)  // → lessonId
```

---

## 8. Vấn đề kỹ thuật & Giải pháp

### 8.1 Sync transcript với video (iframe cross-origin)

**Vấn đề:** Không thể access `currentTime` của video trong Drive iframe do cross-origin policy.

**Giải pháp:** Thanh timestamp thủ công đặt bên ngoài iframe:
- `<input type="range">` hiển thị dưới video
- User kéo để sync vị trí → highlight dòng transcript tương ứng
- Có thể bổ sung nút play/pause giả để tăng UX

### 8.2 Fetch file .srt từ Drive

**Yêu cầu:** File `.srt` phải ở chế độ **"Anyone with the link"** trên Drive.

**Cách fetch:**
```javascript
const url = `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media&key=${API_KEY}`;
const response = await fetch(url);
const text = await response.text();
```

**Lưu ý CORS:** Drive API hỗ trợ CORS cho public files với API Key.

### 8.3 Scan folder Admin

**Flow:**
```
listFolderContents(courseFolderId)
  → filter mimeType = 'application/vnd.google-apps.folder'  → sections
  → sort theo tên (01, 02, ...)

for each section:
  listFolderContents(sectionFolderId)
    → group files theo prefix 3 số đầu
    → trong mỗi group: phân loại theo extension + suffix
```

**Group logic:**
```javascript
// Tên file: "001 A HUGE welcome!_en.srt"
// → prefix = "001"
// → type = srtEn (có "_en" + ".srt")
```

### 8.4 Bảo mật API Key

- Drive API Key chỉ cần **read** permission
- Restrict key: chỉ cho phép domain deploy (Firebase Hosting domain)
- Restrict API: chỉ Google Drive API
- Firestore rules: chỉ cho phép authenticated user (uid của owner)

---

## 9. Firebase Security Rules

```javascript
// Firestore rules
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Chỉ owner mới có quyền đọc/ghi
    match /{document=**} {
      allow read, write: if request.auth != null 
        && request.auth.uid == "YOUR_UID_HERE";
    }
  }
}
```

---

## 10. Roadmap phát triển

### Phase 1 — Core (MVP)
- [ ] `index.html` — Google Login
- [ ] `firebase-config.js` + `auth.js`
- [ ] `dashboard.html` — Danh sách khóa
- [ ] `course.html` — Chi tiết khóa + danh sách bài
- [ ] `lesson.html` — Video player + layout 2 cột
- [ ] `srt-parser.js` + hiển thị transcript
- [ ] `progress.js` — Đánh dấu hoàn thành

### Phase 2 — Admin
- [ ] `admin.html` — UI quản lý
- [ ] `drive.js` — Drive API integration
- [ ] `admin-scan.js` — Scan folder logic
- [ ] Sửa / thêm / xóa khóa học, section, bài học

### Phase 3 — Polish
- [ ] Transcript sync với thanh timestamp thủ công
- [ ] Ghi chú bài học (lưu Firestore)
- [ ] Tài nguyên đính kèm (PDF, HTML viewer)
- [ ] Responsive mobile
- [ ] Thêm hỗ trợ phụ đề VI-EN song ngữ

---

## 11. Môi trường & Cấu hình

### Firebase project setup
1. Tạo project tại [console.firebase.google.com](https://console.firebase.google.com)
2. Enable: Authentication (Google provider), Firestore Database, Hosting
3. Copy config vào `js/firebase-config.js`

### Google Drive API setup
1. Tạo project tại [console.cloud.google.com](https://console.cloud.google.com)
2. Enable **Google Drive API**
3. Tạo **API Key** → restrict domain + API
4. Thêm key vào `js/drive.js`

### Cấu hình file Drive
- Tất cả file `.mp4`, `.srt`, `.pdf`, `.html` cần share: **"Anyone with the link" (Viewer)**
- Không cần share folder, chỉ cần share từng file (hoặc share cả folder cho tiện)

---

*Tài liệu phân tích — phiên bản 1.0*
