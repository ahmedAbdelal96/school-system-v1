# 📁 File Upload System - Architecture & Best Practices

## 🎯 Overview

A production-ready, reusable file upload system for NestJS that handles images, documents, and any file types with proper validation, storage, and management.

---

## 🏗️ Architecture

```
src/
├── modules/
│   ├── uploads/                    # Main upload module
│   │   ├── uploads.module.ts
│   │   ├── uploads.service.ts
│   │   ├── uploads.controller.ts
│   │   ├── dto/
│   │   │   ├── upload-file.dto.ts
│   │   │   └── file-filter.dto.ts
│   │   ├── interceptors/
│   │   │   ├── file-upload.interceptor.ts
│   │   │   └── image-transform.interceptor.ts
│   │   ├── validators/
│   │   │   ├── file-type.validator.ts
│   │   │   └── file-size.validator.ts
│   │   └── entities/
│   │       └── upload.entity.ts
│   │
│   ├── storage/                    # Storage providers
│   │   ├── storage.module.ts
│   │   ├── storage.service.ts      # Abstract interface
│   │   ├── providers/
│   │   │   ├── local-storage.provider.ts
│   │   │   ├── s3-storage.provider.ts
│   │   │   └── azure-storage.provider.ts
│   │   └── interfaces/
│   │       └── storage-provider.interface.ts
│   │
│   └── image-processing/           # Image optimization
│       ├── image-processing.module.ts
│       ├── image-processing.service.ts
│       └── processors/
│           ├── resize.processor.ts
│           ├── compress.processor.ts
│           └── thumbnail.processor.ts
│
└── common/
    ├── decorators/
    │   ├── upload-file.decorator.ts
    │   └── upload-files.decorator.ts
    ├── guards/
    │   └── file-type.guard.ts
    └── utils/
        ├── file-name-generator.ts
        └── mime-type-checker.ts
```

---

## 📋 Best Practices

### 1. Storage Strategy

**Use Multiple Storage Providers:**

- **Local Storage**: Development & small files
- **AWS S3**: Production (recommended)
- **Azure Blob Storage**: Enterprise
- **Google Cloud Storage**: Alternative

**Why?**

- Easy to switch between environments
- Scalable for production
- Cost-effective

### 2. File Validation

**Multi-Layer Validation:**

1. **File Type**: Check MIME type and extension
2. **File Size**: Prevent large uploads
3. **File Name**: Sanitize and validate
4. **Image Validation**: Verify actual image content
5. **Virus Scanning**: Optional for sensitive apps

### 3. File Organization

**Directory Structure:**

```
uploads/
├── users/
│   ├── avatars/
│   │   ├── original/
│   │   ├── thumbnail/
│   │   └── compressed/
│   └── documents/
├── schools/
│   ├── logos/
│   └── documents/
├── students/
├── teachers/
└── temp/              # Cleanup after processing
```

### 4. Security

- **Sanitize file names** (remove special characters)
- **Generate unique names** (UUID + timestamp)
- **Store outside public root**
- **Validate MIME types** (don't trust extensions)
- **Limit file sizes** per type
- **Use signed URLs** for private files
- **Scan for viruses** (ClamAV integration)

### 5. Performance

- **Use streaming** for large files
- **Process images asynchronously** (Bull Queue)
- **Generate thumbnails** on upload
- **Compress images** automatically
- **Cache frequently accessed files**
- **Use CDN** for serving

### 6. Database Integration

**Store metadata in database:**

```typescript
{
  id: uuid;
  fileName: 'user-avatar-123.jpg';
  originalName: 'my-photo.jpg';
  mimeType: 'image/jpeg';
  size: 1024000;
  path: '/uploads/users/avatars/...';
  url: 'https://cdn.example.com/...';
  type: 'avatar' | 'document' | 'logo';
  relatedEntity: 'users';
  relatedEntityId: 'user-id';
  uploadedBy: 'user-id';
  isPublic: boolean;
  metadata: {
    (width, height, format);
  }
  createdAt: timestamp;
  updatedAt: timestamp;
}
```

---

## 🎨 Implementation Strategy

### Phase 1: Core Upload Module (Required)

1. Create Uploads Module
2. Create Storage Service (abstraction)
3. Implement Local Storage Provider
4. Add file validation
5. Create upload controller & endpoints

### Phase 2: Production Storage (Recommended)

1. Implement S3 Storage Provider
2. Add environment-based switching
3. Configure signed URLs
4. Add CDN integration

### Phase 3: Image Processing (Nice to Have)

1. Add Sharp for image processing
2. Create resize/compress services
3. Generate thumbnails automatically
4. Queue processing (Bull)

### Phase 4: Advanced Features (Optional)

1. Direct browser upload (presigned URLs)
2. Chunked uploads for large files
3. Progress tracking
4. Virus scanning
5. Watermarking

---

## 🔧 Technology Stack

### Required Dependencies

```json
{
  "@nestjs/platform-express": "^10.0.0",
  "multer": "^1.4.5-lts.1",
  "@types/multer": "^1.4.7",
  "uuid": "^9.0.0"
}
```

### Recommended (Production)

```json
{
  "@aws-sdk/client-s3": "^3.0.0",
  "@aws-sdk/s3-request-presigner": "^3.0.0",
  "sharp": "^0.33.0", // Image processing
  "@nestjs/bull": "^10.0.0", // Queue processing
  "bull": "^4.0.0"
}
```

### Optional (Advanced)

```json
{
  "clamscan": "^2.0.0", // Virus scanning
  "file-type": "^18.0.0", // Better MIME detection
  "jimp": "^0.22.0", // Alternative image processing
  "multer-s3": "^3.0.1" // Direct S3 upload
}
```

---

## 📝 Usage Examples

### Example 1: Single File Upload

```typescript
@Post('avatar')
@UseInterceptors(FileInterceptor('file'))
async uploadAvatar(
  @UploadedFile() file: Express.Multer.File,
  @CurrentUser() user: User
) {
  return await this.uploadsService.uploadFile(file, {
    type: 'avatar',
    relatedEntity: 'users',
    relatedEntityId: user.id,
    folder: 'users/avatars',
    generateThumbnail: true,
    compress: true,
  });
}
```

### Example 2: Multiple Files Upload

```typescript
@Post('documents')
@UseInterceptors(FilesInterceptor('files', 10))
async uploadDocuments(
  @UploadedFiles() files: Express.Multer.File[],
  @CurrentUser() user: User
) {
  return await this.uploadsService.uploadFiles(files, {
    type: 'document',
    relatedEntity: 'schools',
    relatedEntityId: user.schoolId,
    folder: 'schools/documents',
  });
}
```

### Example 3: Using Decorator

```typescript
@Post('logo')
@UploadFile({
  fieldName: 'logo',
  fileType: ['image/jpeg', 'image/png'],
  maxSize: 2 * 1024 * 1024, // 2MB
})
async uploadLogo(
  @UploadedFile() file: Express.Multer.File,
  @Body() dto: CreateSchoolDto
) {
  // File is already validated
  const uploadResult = await this.uploadsService.upload(file);
  return this.schoolsService.create({
    ...dto,
    logo: uploadResult.url,
  });
}
```

---

## 🎯 Recommended Approach

### For Your Use Case (Schools/Users System)

**I recommend:**

1. **Start Simple** (Phase 1)
   - Local storage for development
   - Basic validation
   - Database tracking

2. **Scale for Production** (Phase 2)
   - Add S3 storage
   - Environment-based switching
   - CDN integration

3. **Optimize Images** (Phase 3)
   - Add Sharp for processing
   - Auto-generate thumbnails
   - Compress on upload

4. **Enterprise Features** (Phase 4)
   - Direct browser uploads
   - Presigned URLs
   - Advanced security

---

## 💾 Storage Provider Comparison

| Feature         | Local  | S3         | Azure      | GCS          |
| --------------- | ------ | ---------- | ---------- | ------------ |
| **Cost**        | Free   | Low        | Medium     | Low          |
| **Scalability** | Low    | Excellent  | Excellent  | Excellent    |
| **Speed**       | Fast   | Fast       | Fast       | Fast         |
| **Reliability** | Medium | 99.99%     | 99.95%     | 99.95%       |
| **CDN**         | Manual | Yes        | Yes        | Yes          |
| **Backup**      | Manual | Auto       | Auto       | Auto         |
| **Best For**    | Dev    | Production | Enterprise | Google Cloud |

---

## 🔐 Security Checklist

- [ ] Validate file types (MIME + extension)
- [ ] Limit file sizes per type
- [ ] Sanitize file names
- [ ] Generate unique names (UUID)
- [ ] Store outside public directory
- [ ] Use signed URLs for private files
- [ ] Implement access control
- [ ] Scan for viruses (optional)
- [ ] Rate limit uploads
- [ ] Log all upload activities
- [ ] Delete old/unused files
- [ ] Backup important files

---

## 📊 File Size Recommendations

```typescript
const FILE_SIZE_LIMITS = {
  avatar: 2 * 1024 * 1024, // 2MB
  logo: 5 * 1024 * 1024, // 5MB
  document: 10 * 1024 * 1024, // 10MB
  video: 100 * 1024 * 1024, // 100MB
  image: 5 * 1024 * 1024, // 5MB
};
```

---

## 🎨 Image Processing Recommendations

### For Avatars/Logos

```typescript
{
  formats: ['jpg', 'png', 'webp'],
  sizes: {
    original: { width: 1024, height: 1024 },
    large: { width: 512, height: 512 },
    medium: { width: 256, height: 256 },
    thumbnail: { width: 64, height: 64 },
  },
  quality: 85,
  compress: true,
}
```

---

## 🚀 Quick Start Recommendation

**For your school management system, I recommend:**

### Step 1: Install Dependencies

```bash
npm install @nestjs/platform-express multer uuid sharp
npm install --save-dev @types/multer
```

### Step 2: Create Upload Module

- Single, reusable service
- Local storage for dev
- Ready to add S3 later

### Step 3: Add to Schools/Users

- Upload logo when creating school
- Upload avatar when creating user
- Store URL in database

### Step 4: Add Image Processing

- Auto-resize to standard sizes
- Generate thumbnails
- Compress images

---

## 📚 Next Steps

**I can help you implement:**

1. ✅ Complete Upload Module (recommended)
2. ✅ Storage Service with Local + S3
3. ✅ Image Processing Service
4. ✅ Upload Decorators
5. ✅ Database Integration
6. ✅ Usage in Schools/Users modules

**Which would you like me to implement first?**

---

**Let me know and I'll create the complete, production-ready implementation! 🚀**
