import { Injectable } from '@nestjs/common';
import { AppLoggerService } from '../../../../logger/logger.service';
import { EventPhotoRepository } from '../repositories/interaction.repository';
import { EventValidationService } from './event-validation.service';
import { EventPhotos } from '@prisma/client';

/**
 * ============================================================================
 * EVENT PHOTO SERVICE
 * ============================================================================
 *
 * **Single Responsibility**: Photo Gallery Management for Events
 *
 * **Purpose**:
 * - Upload event photos
 * - Manage photo gallery
 * - Set cover photo
 * - Moderate photos
 *
 * ============================================================================
 */

export interface AddPhotoInput {
  eventId: string;
  uploadedBy: string;
  photoUrl: string;
  thumbnailUrl?: string;
  caption?: string;
  captionAr?: string;
  isCover?: boolean;
}

@Injectable()
export class EventPhotoService {
  constructor(
    private readonly photoRepository: EventPhotoRepository,
    private readonly validationService: EventValidationService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(EventPhotoService.name);
  }

  // =========================================================================
  // PHOTO OPERATIONS
  // =========================================================================

  /**
   * Add photo to event gallery
   */
  async addPhoto(input: AddPhotoInput): Promise<EventPhotos> {
    this.logger.log(`Adding photo to event: ${input.eventId}`);

    // Validate event exists and allows photos
    const event = await this.validationService.validateExists(input.eventId);
    this.validationService.validatePhotosAllowed(event);

    // If setting as cover, unset current cover
    if (input.isCover) {
      await this.photoRepository.unsetCover(input.eventId);
    }

    const photo = await this.photoRepository.create({
      schoolId: event.schoolId,
      eventId: input.eventId,
      uploadedBy: input.uploadedBy,
      fileName: input.photoUrl.split('/').pop() || 'photo',
      fileUrl: input.photoUrl,
      thumbnailUrl: input.thumbnailUrl,
      caption: input.caption,
      captionAr: input.captionAr,
    });

    this.logger.log(`Photo added: ${photo.id}`);
    return photo;
  }

  /**
   * Add multiple photos
   */
  async addPhotos(
    eventId: string,
    uploadedBy: string,
    photos: Array<{ url: string; thumbnail?: string; caption?: string }>,
  ): Promise<EventPhotos[]> {
    this.logger.log(`Adding ${photos.length} photos to event: ${eventId}`);

    const event = await this.validationService.validateExists(eventId);
    this.validationService.validatePhotosAllowed(event);

    const results: EventPhotos[] = [];

    for (const photo of photos) {
      const created = await this.photoRepository.create({
        schoolId: event.schoolId,
        eventId,
        uploadedBy,
        fileName: photo.url.split('/').pop() || 'photo',
        fileUrl: photo.url,
        thumbnailUrl: photo.thumbnail,
        caption: photo.caption,
      });
      results.push(created);
    }

    return results;
  }

  /**
   * Update photo details
   */
  async updatePhoto(
    photoId: string,
    data: { caption?: string; captionAr?: string },
  ): Promise<EventPhotos> {
    this.logger.log(`Updating photo: ${photoId}`);
    return this.photoRepository.update(photoId, data);
  }

  /**
   * Delete photo
   */
  async deletePhoto(photoId: string): Promise<void> {
    this.logger.log(`Deleting photo: ${photoId}`);
    await this.photoRepository.delete(photoId);
  }

  /**
   * Set photo as cover
   * Note: isCover field not in schema - using order=0 as primary photo
   */
  async setCoverPhoto(eventId: string, photoId: string): Promise<EventPhotos> {
    this.logger.log(`Setting cover photo: ${photoId} for event ${eventId}`);

    // Unset current cover (no-op since isCover doesn't exist)
    await this.photoRepository.unsetCover(eventId);

    // Set photo order to 0 to make it first
    return this.photoRepository.update(photoId, { order: 0 });
  }

  /**
   * Get all photos for event
   */
  async getPhotos(
    eventId: string,
    page = 1,
    limit = 20,
  ): Promise<{
    data: EventPhotos[];
    total: number;
  }> {
    const event = await this.validationService.validateExists(eventId);
    return this.photoRepository.findByEvent(event.schoolId, eventId, false, page, limit);
  }

  /**
   * Get cover photo for event
   */
  async getCoverPhoto(eventId: string): Promise<EventPhotos | null> {
    const event = await this.validationService.validateExists(eventId);
    return this.photoRepository.findCover(event.schoolId, eventId);
  }

  /**
   * Get photo count for event
   */
  async getPhotoCount(eventId: string): Promise<number> {
    const event = await this.validationService.validateExists(eventId);
    return this.photoRepository.countByEvent(event.schoolId, eventId);
  }
}
