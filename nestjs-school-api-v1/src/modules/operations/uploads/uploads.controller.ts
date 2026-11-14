import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { UploadsService } from './uploads.service';
import { UploadFileDto } from './dto/upload-file.dto';
import { QueryUploadsDto } from './dto/query-uploads.dto';
import { Upload } from './entities/upload.entity';
import { Auth } from '../../platform/auth/decorators/auth.decorator';
import { Public } from '../../platform/auth/decorators/public.decorator';
import { CurrentUser } from '../../platform/auth/decorators/current-user.decorator';
import { CurrentSchool } from '../../platform/auth/decorators/current-school.decorator';
import { UploadActor, UPLOAD_PERMISSIONS } from './uploads-access-policy.service';
import { UploadFileInterceptor } from './upload-file.interceptor';

@ApiTags('Uploads')
@Controller('uploads')
@Auth()
@ApiBearerAuth('JWT-auth')
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Post()
  @Auth({
    permissions: [UPLOAD_PERMISSIONS.upload],
  })
  @UseInterceptors(UploadFileInterceptor('file'))
  @ApiOperation({ summary: 'Upload a file' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'File upload with metadata',
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        category: {
          type: 'string',
          enum: ['Avatar', 'Logo', 'Document', 'Image', 'Video', 'Audio', 'Other'],
        },
        accessLevel: { type: 'string', enum: ['Public', 'Private', 'School', 'Authorized'] },
        relatedEntity: { type: 'string' },
        relatedEntityId: { type: 'string' },
        generateThumbnail: { type: 'boolean' },
        compress: { type: 'boolean' },
      },
      required: ['file', 'category'],
    },
  })
  @ApiResponse({ status: 201, description: 'File uploaded successfully', type: Upload })
  async uploadFile(
    @UploadedFile() file: Express.Multer.File,
    @Query('schoolId') _targetSchoolId: string | undefined,
    @Body() uploadDto: UploadFileDto,
    @CurrentUser() actor: UploadActor,
    @CurrentSchool() schoolId: string,
  ) {
    if (!file) throw new BadRequestException('No file provided');
    return this.uploadsService.uploadFile(file, uploadDto, actor.sub, schoolId, actor);
  }

  @Get()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    permissions: [UPLOAD_PERMISSIONS.read],
  })
  @ApiOperation({ summary: 'Get authorized uploads with bounded pagination' })
  @ApiResponse({ status: 200, description: 'Returns authorized uploads with pagination' })
  async findAll(
    @Query() query: QueryUploadsDto,
    @CurrentUser() actor: UploadActor,
    @CurrentSchool() schoolId: string,
  ) {
    return this.uploadsService.findAll(query, actor, schoolId);
  }

  @Get('stats/overview')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    permissions: [UPLOAD_PERMISSIONS.read],
  })
  @ApiOperation({ summary: 'Get uploads statistics for the active school' })
  async getStats(@CurrentUser() actor: UploadActor, @CurrentSchool() schoolId: string) {
    return this.uploadsService.getStats(actor, schoolId);
  }

  @Get(':id/public')
  @Public()
  @ApiOperation({ summary: 'Deliver an explicitly public school branding asset' })
  async getPublicContent(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('thumbnail') thumbnail?: string,
    @Res({ passthrough: true }) response?: Response,
  ) {
    const content = await this.uploadsService.getPublicContent(id, thumbnail === 'true');
    this.applyDeliveryHeaders(response, content);
    return new StreamableFile(content.stream, {
      type: content.mimeType,
      length: content.size,
      disposition: `${content.disposition}; filename*=UTF-8''${encodeURIComponent(content.fileName)}`,
    });
  }

  @Get(':id/content')
  @Auth()
  @ApiOperation({ summary: 'Deliver an authorized upload' })
  async getContent(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('thumbnail') thumbnail: string | undefined,
    @CurrentUser() actor: UploadActor,
    @CurrentSchool() schoolId: string,
    @Res({ passthrough: true }) response?: Response,
  ) {
    const content = await this.uploadsService.getContent(id, actor, schoolId, thumbnail === 'true');
    this.applyDeliveryHeaders(response, content);
    return new StreamableFile(content.stream, {
      type: content.mimeType,
      length: content.size,
      disposition: `${content.disposition}; filename*=UTF-8''${encodeURIComponent(content.fileName)}`,
    });
  }

  private applyDeliveryHeaders(
    response: Response | undefined,
    content: { cacheControl: string; contentSecurityPolicy: string },
  ): void {
    response?.setHeader('X-Content-Type-Options', 'nosniff');
    response?.setHeader('Cache-Control', content.cacheControl);
    response?.setHeader('Content-Security-Policy', content.contentSecurityPolicy);
  }

  @Get(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    permissions: [UPLOAD_PERMISSIONS.read],
  })
  @ApiOperation({ summary: 'Get authorized upload metadata' })
  @ApiResponse({ status: 200, description: 'Returns safe upload metadata', type: Upload })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: UploadActor,
    @CurrentSchool() schoolId: string,
  ) {
    return this.uploadsService.findOne(id, actor, schoolId);
  }

  @Delete(':id')
  @Auth()
  @ApiOperation({ summary: 'Soft-delete an upload owned by the actor or managed by policy' })
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: UploadActor,
    @CurrentSchool() schoolId: string,
  ) {
    return this.uploadsService.remove(id, actor, schoolId);
  }

  @Patch(':id/restore')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    permissions: [UPLOAD_PERMISSIONS.restore],
  })
  @ApiOperation({ summary: 'Restore an authorized soft-deleted upload' })
  async restore(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: UploadActor,
    @CurrentSchool() schoolId: string,
  ) {
    return this.uploadsService.restore(id, actor, schoolId);
  }

  @Delete(':id/hard')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
    permissions: [UPLOAD_PERMISSIONS.hardDelete],
  })
  @ApiOperation({ summary: 'Permanently delete an authorized upload' })
  async hardDelete(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: UploadActor,
    @CurrentSchool() schoolId: string,
  ) {
    return this.uploadsService.hardDelete(id, actor, schoolId);
  }
}
