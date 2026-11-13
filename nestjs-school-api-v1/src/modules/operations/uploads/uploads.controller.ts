/**
 * Uploads Controller
 *
 * Provides REST API endpoints for file upload operations.
 *
 * Endpoints:
 * - POST /uploads - Upload a file
 * - GET /uploads - Get all uploads with filters
 * - GET /uploads/:id - Get specific upload details
 * - DELETE /uploads/:id - Delete an upload (soft delete)
 * - DELETE /uploads/:id/hard - Permanently delete an upload (admin only)
 */

import {
  Controller,
  Post,
  Get,
  Delete,
  Patch,
  Body,
  Param,
  Query,
  UseInterceptors,
  UploadedFile,
  ParseUUIDPipe,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiConsumes,
  ApiBody,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { UploadsService } from './uploads.service';
import { UploadFileDto } from './dto/upload-file.dto';
import { QueryUploadsDto } from './dto/query-uploads.dto';
import { Upload } from './entities/upload.entity';
import { Auth } from '../../platform/auth/decorators/auth.decorator';
import { CurrentUser } from '../../platform/auth/decorators/current-user.decorator';
import { CurrentSchool } from '../../platform/auth/decorators/current-school.decorator';

@ApiTags('Uploads') // Groups endpoints in Swagger documentation
@Controller('uploads')
@Auth() // Require authentication
@ApiBearerAuth() // Show auth in Swagger
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  /**
   * Upload a single file
   *
   * This endpoint accepts a file and metadata.
   * The file is validated, stored, and metadata saved to database.
   */
  @Post()
  @UseInterceptors(FileInterceptor('file')) // 'file' is the form field name
  @ApiOperation({ summary: 'Upload a file' })
  @ApiConsumes('multipart/form-data') // Tells Swagger this accepts file uploads
  @ApiBody({
    description: 'File upload with metadata',
    schema: {
      type: 'object',
      properties: {
        // The file field
        file: {
          type: 'string',
          format: 'binary',
          description: 'File to upload',
        },
        // Other fields from UploadFileDto
        category: {
          type: 'string',
          enum: ['Avatar', 'Logo', 'Document', 'Image', 'Video', 'Audio', 'Other'],
          description: 'File category',
        },
        accessLevel: {
          type: 'string',
          enum: ['Public', 'Private', 'School', 'Authorized'],
          description: 'Access level',
        },
        relatedEntity: {
          type: 'string',
          description: 'Related entity (users, schools, etc.)',
        },
        relatedEntityId: {
          type: 'string',
          description: 'ID of related entity',
        },
        generateThumbnail: {
          type: 'boolean',
          description: 'Generate thumbnail for images',
        },
        compress: {
          type: 'boolean',
          description: 'Compress image files',
        },
      },
      required: ['file', 'category'],
    },
  })
  @ApiResponse({
    status: 201,
    description: 'File uploaded successfully',
    type: Upload,
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid file or data' })
  @ApiResponse({ status: 401, description: 'Unauthorized - authentication required' })
  async uploadFile(
    @UploadedFile() file: Express.Multer.File,
    @Body() uploadDto: UploadFileDto,
    @CurrentUser('id') userId: string, // Get current user ID from JWT
    @CurrentSchool() schoolId: string, // Get current school ID from JWT
  ) {
    // Validate that file was provided
    if (!file) {
      throw new BadRequestException('No file provided');
    }

    // Call service to handle upload
    return await this.uploadsService.uploadFile(file, uploadDto, userId, schoolId);
  }

  /**
   * Get all uploads with filtering and pagination
   */
  @Get()
  @ApiOperation({ summary: 'Get all uploads' })
  @ApiResponse({
    status: 200,
    description: 'Returns list of uploads with pagination',
  })
  async findAll(@Query() query: QueryUploadsDto, @CurrentSchool() schoolId: string) {
    return await this.uploadsService.findAll(query, schoolId);
  }

  /**
   * Get uploads stats overview for current school
   */
  @Get('stats/overview')
  @ApiOperation({ summary: 'Get uploads stats overview' })
  @ApiResponse({
    status: 200,
    description: 'Returns uploads stats overview',
  })
  async getStats(@CurrentSchool() schoolId: string) {
    return await this.uploadsService.getStats(schoolId);
  }

  /**
   * Get a specific upload by ID
   */
  @Get(':id')
  @ApiOperation({ summary: 'Get upload by ID' })
  @ApiResponse({
    status: 200,
    description: 'Returns upload details',
    type: Upload,
  })
  @ApiResponse({ status: 404, description: 'Upload not found' })
  async findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentSchool() schoolId: string) {
    return await this.uploadsService.findOne(id, schoolId);
  }

  /**
   * Delete an upload (soft delete)
   * Users can only delete their own uploads
   */
  @Delete(':id')
  @ApiOperation({ summary: 'Delete an upload (soft delete)' })
  @ApiResponse({ status: 200, description: 'Upload deleted successfully' })
  @ApiResponse({ status: 403, description: 'Forbidden - not your upload' })
  @ApiResponse({ status: 404, description: 'Upload not found' })
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId: string,
  ) {
    return await this.uploadsService.remove(id, userId, schoolId);
  }

  /**
   * Restore a soft-deleted upload
   */
  @Patch(':id/restore')
  @ApiOperation({ summary: 'Restore a soft-deleted upload' })
  @ApiResponse({ status: 200, description: 'Upload restored successfully' })
  @ApiResponse({ status: 404, description: 'Upload not found' })
  async restore(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
    @CurrentSchool() schoolId: string,
  ) {
    return await this.uploadsService.restore(id, userId, schoolId);
  }

  /**
   * Permanently delete an upload (hard delete)
   * Only admins can do this
   */
  @Delete(':id/hard')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
  })
  @ApiOperation({ summary: 'Permanently delete an upload (admin only)' })
  @ApiResponse({ status: 200, description: 'Upload permanently deleted' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Upload not found' })
  async hardDelete(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentSchool() schoolId: string,
  ) {
    return await this.uploadsService.hardDelete(id, schoolId);
  }
}
