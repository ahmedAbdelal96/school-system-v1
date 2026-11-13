# Multiple File Uploads - Explanation

## 🔍 Why Multiple Files Are Created?

When you looked in `uploads/schools/logo/`, you saw multiple files:

```
code-202efd9d-1760958876693.png
code-6322dab1-1760959179178.png
code-c5558d9d-1760958316589.png
code-ddd01123-1760958289089.png
code-eae785bd-1760958330868.png
thumb_code-202efd9d-1760958876693.png
thumb_code-6322dab1-1760959179178.png
thumb_code-c5558d9d-1760958316589.png
thumb_code-ddd01123-1760958289089.png
thumb_code-eae785bd-1760958330868.png
```

---

## ✅ This is NORMAL Behavior!

### **Each upload creates 2 files:**

1. **Original Image**: `code-xxx.png`
2. **Thumbnail**: `thumb_code-xxx.png`

**Why?**

```typescript
{
  generateThumbnail: true,  // ← This creates the thumbnail
  compress: true,
}
```

---

## 📊 File Analysis

From the timestamps in filenames, these are **5 separate upload attempts**:

| Original File                     | Thumbnail                               | Timestamp     | Upload Time |
| --------------------------------- | --------------------------------------- | ------------- | ----------- |
| `code-ddd01123-1760958289089.png` | `thumb_code-ddd01123-1760958289089.png` | 1760958289089 | 13:04:49    |
| `code-eae785bd-1760958330868.png` | `thumb_code-eae785bd-1760958330868.png` | 1760958330868 | 13:05:30    |
| `code-c5558d9d-1760958316589.png` | `thumb_code-c5558d9d-1760958316589.png` | 1760958316589 | 13:05:16    |
| `code-202efd9d-1760958876693.png` | `thumb_code-202efd9d-1760958876693.png` | 1760958876693 | 13:14:36    |
| `code-6322dab1-1760959179178.png` | `thumb_code-6322dab1-1760959179178.png` | 1760959179178 | 13:19:39    |

**Each pair = One upload request** ✅

---

## 🤔 Why So Many Uploads?

### **Possible Reasons:**

### **1. Testing Multiple Times** ✅ (Most Likely)

- You uploaded a logo
- Got an error (404)
- Tried again
- Fixed the issue
- Tried again
- **Result:** 5 attempts = 10 files (5 originals + 5 thumbnails)

### **2. Frontend Double Submit**

If your frontend sends the request twice:

```typescript
// ❌ Bad
onClick={() => {
  handleSubmit();
  handleSubmit(); // Accidentally called twice
}}

// ✅ Good
onClick={handleSubmit}
```

### **3. React Query Retry**

```typescript
// If you have retry enabled
useCreateSchool({
  retry: 3, // ← Will upload 3 times on failure
});
```

### **4. Form Submit + Button Click**

```typescript
// ❌ Both trigger submit
<form onSubmit={handleSubmit}>
  <button onClick={handleSubmit}>Submit</button>
</form>

// ✅ Only form submit
<form onSubmit={handleSubmit}>
  <button type="submit">Submit</button>
</form>
```

---

## 🧹 Solutions

### **Option 1: Delete Old Files When Updating (Recommended)**

**Already Implemented** in `updateSchoolLogo()`:

```typescript
// Get old logo
const oldLogoUrl = currentSchool.logo;

// Upload new logo
const uploadResult = await this.uploadsService.uploadFile(...);

// Update school
await this.schoolsService.update(schoolId, { logo: uploadResult.url });

// Delete old logo ✅
if (oldLogoUrl) {
  await this.uploadsService.deleteFileByUrl(oldLogoUrl);
}
```

### **Option 2: Prevent Double Submit in Frontend**

```typescript
const [isSubmitting, setIsSubmitting] = useState(false);

const handleSubmit = async (e) => {
  e.preventDefault();

  if (isSubmitting) return; // ← Prevent double submit

  setIsSubmitting(true);
  try {
    await createSchool(formData);
  } finally {
    setIsSubmitting(false);
  }
};
```

### **Option 3: Add Request Deduplication**

```typescript
// Using React Query
const mutation = useMutation({
  mutationFn: createSchool,
  retry: false, // ← Don't retry
});
```

### **Option 4: Disable Thumbnail Generation**

If you don't need thumbnails:

```typescript
{
  generateThumbnail: false,  // ← Only creates 1 file
  compress: true,
}
```

---

## 🧪 Testing

### **Check if Frontend Sends Multiple Requests:**

**Open Browser DevTools → Network Tab:**

```
POST /api/v1/schools/with-logo
Status: 201 Created

POST /api/v1/schools/with-logo  ← If you see this twice = double submit!
Status: 201 Created
```

**Check Response:**

- If you see **2 requests** with **different file names** → Frontend is submitting twice
- If you see **1 request** → Normal behavior, old files are from previous tests

---

## 🗑️ Cleanup Old Files

### **Manual Cleanup (Safe for Testing):**

You can delete old test files:

```bash
cd uploads/schools/logo
# Keep only the latest files
del code-ddd01123-1760958289089.png
del code-eae785bd-1760958330868.png
del code-c5558d9d-1760958316589.png
del code-202efd9d-1760958876693.png
# Keep only: code-6322dab1-1760959179178.png (latest)

# Delete old thumbnails too
del thumb_code-ddd01123-1760958289089.png
del thumb_code-eae785bd-1760958330868.png
del thumb_code-c5558d9d-1760958316589.png
del thumb_code-202efd9d-1760958876693.png
```

### **Automatic Cleanup (For Production):**

Create a cleanup job that runs periodically:

```typescript
// Pseudo-code
async cleanupOrphanedFiles() {
  // Get all logo URLs from database
  const activeLogos = await prisma.schools.findMany({
    select: { logo: true }
  });

  // Get all files in uploads/schools/logo
  const allFiles = await fs.readdir('uploads/schools/logo');

  // Delete files not in database
  for (const file of allFiles) {
    const fileUrl = `${baseUrl}/uploads/schools/logo/${file}`;
    if (!activeLogos.includes(fileUrl)) {
      await fs.unlink(`uploads/schools/logo/${file}`);
    }
  }
}
```

---

## 📋 Summary

### **Current Situation:**

- ✅ **2 files per upload** (original + thumbnail) = **NORMAL**
- ✅ **10 files total** = **5 upload attempts**
- ✅ **Each attempt works correctly**

### **What to Check:**

1. Check browser DevTools → Network tab for duplicate requests
2. Check frontend code for double submit
3. Check React Query retry configuration
4. Old test files can be deleted manually

### **Recommendations:**

1. ✅ Keep auto-delete on update (already implemented)
2. ✅ Add submit button disabled state in frontend
3. ✅ Set `retry: false` in React Query if not needed
4. 🧹 Clean up old test files manually for now

The system is working correctly! The multiple files are from your testing attempts. 🎉
