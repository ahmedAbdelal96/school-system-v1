import { Body, Controller, ForbiddenException, Get, Param, Patch, Post } from '@nestjs/common';
import { Auth, CurrentSchool } from '../auth/decorators';
import { SaveSchoolSetupDto } from './dto/school-setup.dto';
import { SchoolSetupService } from './school-setup.service';

@Controller('schools/:schoolId/setup')
@Auth({ roles: ['Admin', 'Superadmin'], requireSchoolAccess: true })
export class SchoolSetupController {
  constructor(private readonly service: SchoolSetupService) {}

  @Get()
  async get(@Param('schoolId') schoolId: string, @CurrentSchool() currentSchool: string) {
    this.assertScope(schoolId, currentSchool);
    return this.service.get(schoolId);
  }

  @Patch('progress')
  async save(
    @Param('schoolId') schoolId: string,
    @CurrentSchool() currentSchool: string,
    @Body() dto: SaveSchoolSetupDto,
  ) {
    this.assertScope(schoolId, currentSchool);
    return this.service.save(schoolId, dto);
  }

  @Post('complete')
  async complete(@Param('schoolId') schoolId: string, @CurrentSchool() currentSchool: string) {
    this.assertScope(schoolId, currentSchool);
    return this.service.complete(schoolId);
  }

  private assertScope(targetSchool: string, currentSchool: string): void {
    if (!currentSchool || targetSchool !== currentSchool)
      throw new ForbiddenException('School scope mismatch');
  }
}
