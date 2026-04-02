# LearnSpace — Project Context

> File này dùng để cung cấp context cho AI assistant khi cần support tiếp.
> Paste nội dung file này vào đầu cuộc hội thoại mới.

---

## 1. Tổng quan

Website học cá nhân — quản lý và học video khóa học lưu trên Google Drive.
- **Chỉ 1 user** (owner), không có tính năng multi-user
- **Stack:** HTML + CSS + Bootstrap 5 + Vanilla JS (ES Module), Firebase Firestore + Auth, Google Drive API v3
- **Deploy target:** Firebase Hosting

---

## 2. Cấu trúc thư mục dự án

```
COURSE_LEARN/
├── index.html           ← Login (Google Sign-In)
├── dashboard.html       ← Danh sách khóa học + stats
├── course.html          ← Chi tiết khóa, accordion sections/lessons
├── lesson.html          ← Video player + transcript + ghi chú
├── admin.html           ← Scan Drive folder + quản lý nội dung
└── js/
    ├── firebase-config.js   ← Firebase config + DRIVE_API_KEY + OWNER_UID
    ├── auth.js              ← Google Sign-In, requireAuth guard, export db
    ├── drive.js             ← Drive API v3: listFolder, scanCourse, groupLessonFiles
    ├── srt-parser.js        ← parseSRT(raw) → Array<{startSec,endSec,text}>
    └── progress.js          ← markComplete, saveNote, getCourseProgress
```

---

## 3. Firestore Data Model (Subcollection)

```
courses/{courseId}
│   title, description, driveFolderId, totalLessons, createdAt, updatedAt
│
└── sections/{sectionId}
    │   title, order, driveFolderId, totalLessons
    │
    └── lessons/{lessonId}
            title, order, sectionOrder, duration(s)
            videoFileId, srtEnId, srtViId, srtViEnId
            resources: [{name, fileId, type}]
            notes

lessonIndex/{lessonId}
    courseId, sectionId          ← flat lookup để lesson.html tìm path

progress/{lessonId}
    completed: bool, completedAt, note
```

**Lý do có `lessonIndex`:** `lesson.html` chỉ biết `lessonId` từ URL, cần lookup `courseId + sectionId` để build subcollection path mà không dùng `collectionGroup`.

---

## 4. Google Drive — Cấu trúc folder & quy tắc đặt tên

```
Course_Library/
└── {Tên khóa học}/
    ├── 01 - {Section}/
    │   ├── 001 Lesson name.mp4
    │   ├── 001 Lesson name_en.srt
    │   ├── 001 Lesson name_vi.srt
    │   ├── 001_Lesson_name_vi-en.srt   ← song ngữ (optional)
    │   ├── 001 Lesson name.pdf          ← tài nguyên (optional)
    │   └── 001 Lesson name.html         ← tài nguyên (optional)
    └── 02 - {Section}/
```

**Quy tắc parse tên file trong `drive.js > groupLessonFiles()`:**
- Prefix 3 số: `001`, `002`, ...
- Video: `.mp4` không suffix
- Subtitle EN: `_en.srt`
- Subtitle VI: `_vi.srt`
- Subtitle VI-EN: `_vi-en.srt` hoặc `_vi_en.srt`
- Tài liệu: `.pdf` hoặc `.html` cùng prefix

---

## 5. Các trang & tính năng

### `index.html`
- Google Sign-In popup
- Redirect dashboard nếu đã login
- Chỉ cho owner (check UID)

### `dashboard.html`
- Stats: số khóa, bài đã học, hoàn thành, đang học
- Card "Tiếp tục học" (resume last incomplete lesson)
- Grid khóa học với progress bar
- **Load nhanh:** dùng `Promise.all` load courses + lessons + progress song song

### `course.html`
- Hero banner (gradient theo course index)
- Vòng tròn SVG progress
- Accordion sections → lesson rows (icon ✓/▶/○)
- Nút Resume → bài chưa học đầu tiên

### `lesson.html` — Layout 2 cột (Udemy style)
```
[Topbar: dark, breadcrumb, progress bar]
┌──────────────────────┬──────────────────┐
│  iframe Google Drive │ [Bài học][Phụ đề]│
│  (video embed)       │ Tab toggle:      │
│                      │ - Danh sách bài  │
│ [Timestamp slider]   │ - Transcript SRT │
│ [Tổng quan][Ghi chú] │   [EN][VI][VI-EN]│
│ [Tài nguyên]         │                  │
│ [← Prev][✓Done][→]  │                  │
└──────────────────────┴──────────────────┘
```
- Timestamp slider thủ công (vì iframe Drive không expose `currentTime`)
- Kéo slider → highlight dòng SRT tương ứng
- Auto next sau khi đánh dấu hoàn thành (1s delay)

### `admin.html`
**Tab Scan & Import:**
1. Nhập Drive Folder ID + tên khóa
2. Quét folder → preview cây Section/Lesson
3. Chỉnh sửa tên ngay trên preview
4. Import → Firestore (batch write, tạo cả `lessonIndex`)

**Tab Quản lý khóa học:**
- Card list courses, xem progress
- Mở detail: sửa tên khóa/section/lesson, cập nhật file IDs, thêm/xóa

---

## 6. Firebase config (js/firebase-config.js)

```javascript
const FIREBASE_CONFIG = {
  apiKey: "...",
  authDomain: "learn-space-82002.firebaseapp.com",
  projectId: "learn-space-82002",
  storageBucket: "learn-space-82002.appspot.com",
  messagingSenderId: "...",
  appId: "..."
};
const DRIVE_API_KEY = "...";   // Google Drive API Key (restricted to domain)
const OWNER_UID = "...";       // Firebase UID của owner
```

---

## 7. Firestore Security Rules

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null
        && request.auth.uid == "OWNER_UID_HERE";
    }
  }
}
```

---

## 8. Firebase Auth — Authorized Domains

Đã thêm: `localhost`, `127.0.0.1`
Cần thêm khi deploy: domain Firebase Hosting

---

## 9. Google Drive API Key

- Project: `LEARN-SPACE` trên Google Cloud Console
- Restrict: Websites = `localhost`, `127.0.0.1:*`
- API restrict: Google Drive API only
- Tất cả file `.mp4`, `.srt`, `.pdf` cần share **"Anyone with the link" (Viewer)**

---

## 10. Trạng thái hiện tại (lần cuối update)

- [x] `index.html` — hoạt động, login Google OK
- [x] `dashboard.html` — hiển thị khóa học, đã fix load chậm (Promise.all)
- [x] `admin.html` — scan Drive + import Firestore, subcollection structure
- [x] `course.html` — subcollection, batch progress load
- [x] `lesson.html` — subcollection + `lessonIndex` lookup
- [x] `progress.js` — subcollection compatible
- [ ] Data cũ (2 khóa import 2 lần, cấu trúc flat cũ) → cần xóa và re-import
- [ ] Test lesson page thực tế (video + SRT)
- [ ] Responsive mobile
- [ ] Phụ đề VI-EN song ngữ
- [ ] Transcript sync với slider (đang là highlight theo kéo tay)
- [ ] PDF/HTML resource viewer

---

## 11. Backlog / TODO

### Ưu tiên cao
- Xóa data cũ trong Firestore, re-import với subcollection structure
- Test end-to-end: login → dashboard → course → lesson → video + SRT
- Update Firestore Rules cho subcollection path

### Ưu tiên trung bình
- Responsive mobile (hiện tại chỉ desktop)
- Thêm hỗ trợ VI-EN subtitle
- Resource viewer inline cho PDF/HTML

### Ưu tiên thấp / Nice to have
- Search bài học
- Keyboard shortcut (N = next, P = prev, C = complete)
- Dark mode
- Export tiến trình ra CSV

---

## 12. Các vấn đề kỹ thuật đã giải quyết

| Vấn đề | Giải pháp |
|---|---|
| Firestore query chậm (119 lesson × 1 getDoc) | Batch load với `Promise.all` + progressMap |
| `collectionGroup` cần index phức tạp | Dùng `lessonIndex` flat collection làm lookup |
| iframe Drive không expose `currentTime` | Timestamp slider thủ công bên ngoài iframe |
| Firebase auth/unauthorized-domain | Thêm `localhost` + `127.0.0.1` vào Authorized Domains |
| Firestore rules block all | Sửa `if false` → `if request.auth.uid == OWNER_UID` |

---

*Cập nhật lần cuối: Tháng 3/2026*
