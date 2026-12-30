import { Body, Controller, Get, Post, Request } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool } from '../auth/decorators';
import { ApplyCountryTemplateDto } from './dto/country-template.dto';
import { CountryTemplatesService, TemplateActor } from './country-templates.service';

const ADMIN = {
  roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'],
  requireSchoolAccess: true,
};

/**
 * Country templates (قوالب بلد) at the contract paths
 * GET /school-setup/country-templates and
 * POST /school-setup/apply-template. Admin-only, school-scoped.
 * (The guided setup wizard keeps its own schools/:schoolId/setup
 * routes; these are the template contract routes.)
 */
@ApiTags('School Setup')
@ApiBearerAuth()
@Controller('school-setup')
export class CountryTemplatesController {
  constructor(private readonly templates: CountryTemplatesService) {}

  @Get('country-templates')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Editable country starter templates EG/SA/GULF (admin)' })
  list(@Request() req: any) {
    return this.templates.list(actorFromRequest(req));
  }

  @Post('apply-template')
  @Auth(ADMIN)
  @ApiOperation({ summary: 'Apply a country template atomically, idempotent-ish (admin)' })
  apply(
    @Body() dto: ApplyCountryTemplateDto,
    @CurrentSchool() schoolId: string,
    @Request() req: any,
  ) {
    return this.templates.apply(this.templates.requireSchool(schoolId), actorFromRequest(req), dto);
  }
}

function actorFromRequest(req: any): TemplateActor {
  const user = req?.user ?? {};
  const roles: string[] =
    user.roles ?? (user.role ? [user.role] : user.activePersona ? [user.activePersona] : []);
  return { userId: user.id ?? user.sub, roles };
}
