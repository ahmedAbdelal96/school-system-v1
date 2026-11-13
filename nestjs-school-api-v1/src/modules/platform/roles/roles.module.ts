import { Module } from '@nestjs/common';
import { RolesService } from './roles.service';
import { RolesController } from './roles.controller';
//import { UsersModule } from '../users/users.module';
/**
 * Academic Years Module
 * Contains all the operations related to managing roles
 */
@Module({
  controllers: [RolesController],
  providers: [RolesService],
  exports: [RolesService],
})
export class RolesModule {}
