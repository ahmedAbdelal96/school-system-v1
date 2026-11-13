import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool } from '../auth/decorators';
import { CountersService } from './counters.service';
import { QueryModuleCountersDto } from './dto/query-module-counters.dto';
import { BootstrapModuleCountersDto } from './dto/bootstrap-module-counters.dto';

@ApiTags('Counters')
@ApiBearerAuth('JWT-auth')
@Controller('counters')
export class CountersController {
  constructor(private readonly countersService: CountersService) {}

  @Get(':module/summary')
  @Auth()
  @ApiOperation({
    summary: 'Get module counters summary',
    description:
      'Returns dynamic counters for a module in the current school context. Works with any current/future status keys without schema changes.',
  })
  @ApiParam({ name: 'module', example: 'students' })
  @ApiQuery({ name: 'scope', required: false, example: 'list' })
  async getSummary(
    @CurrentSchool() schoolId: string,
    @Param('module') moduleName: string,
    @Query() query: QueryModuleCountersDto,
  ) {
    return this.countersService.getSummary(schoolId, moduleName, query.scope ?? 'list');
  }

  @Post(':module/bootstrap')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Manager'] })
  @ApiOperation({
    summary: 'Bootstrap module counters',
    description:
      'Seeds default keys for a module (with value 0). Safe to run multiple times and supports adding extra keys.',
  })
  @ApiParam({ name: 'module', example: 'students' })
  async bootstrap(
    @CurrentSchool() schoolId: string,
    @Param('module') moduleName: string,
    @Body() body: BootstrapModuleCountersDto,
  ) {
    return this.countersService.ensurePresetCounters(
      schoolId,
      moduleName,
      body.scope ?? 'list',
      body.extraKeys ?? [],
    );
  }
}
