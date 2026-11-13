/**
 * Storage Module
 *
 * This module provides file storage capabilities with support for multiple providers.
 * Currently implements local storage, but can be extended to support S3, Azure, etc.
 *
 * The module uses the Strategy Pattern - we can swap storage providers without
 * changing the code that uses them.
 */

import { Module, Global } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { StorageService } from './storage.service';
import { LocalStorageProvider } from './providers/local-storage.provider';

@Global() // Make this module available globally so we don't need to import it everywhere
@Module({
  imports: [ConfigModule],
  providers: [
    StorageService,
    LocalStorageProvider,
    // Add more providers here as needed:
    // S3StorageProvider,
    // AzureStorageProvider,
  ],
  exports: [StorageService], // Export so other modules can use it
})
export class StorageModule {}
