import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards, UploadedFile, UseInterceptors, BadRequestException, Query } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { ApiConsumes } from '@nestjs/swagger';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '@prisma/client';
import { PlatformService } from './platform.service';

@ApiTags('Platform administration')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.SUPER_ADMIN)
@Controller('platform')
export class PlatformController {
  constructor(private service: PlatformService) {}
  @Post('people/bulk') bulkPeople(@Body('rows') rows: any[], @CurrentUser() user: any) { return this.service.bulkCreateAgencyPeople(user, rows || []); }
  @Get('people') people(@CurrentUser() user: any, @Query('page') page?: string, @Query('pageSize') pageSize?: string) { return this.service.people(user, Number(page) || 1, Number(pageSize) || 50); }
  @Get('invites') invites(@CurrentUser() user: any, @Query('page') page?: string, @Query('pageSize') pageSize?: string, @Query('q') q?: string) { return this.service.platformInvites(user, Number(page) || 1, Number(pageSize) || 30, q || ''); }
  @Get('invites/:id') invite(@CurrentUser() user: any, @Param('id') id: string) { return this.service.platformInvite(user, id); }
  @Get('audit') audit(@CurrentUser() user: any, @Query('page') page?: string, @Query('pageSize') pageSize?: string) { return this.service.platformAudit(user, Number(page) || 1, Number(pageSize) || 40); }
  @Get('demo-data') demoData() { return this.service.demoDataSummary(); }
  @Post('demo-data/clear') clearDemo(@CurrentUser() user: any) { return this.service.clearDemoData(user); }
  @Get('agencies') agencies(@CurrentUser() user: any) { return this.service.agencies(user); }
  @Patch('agencies/:agencyId') updateAgency(@Param('agencyId') agencyId: string, @Body() body: any, @CurrentUser() user: any) { return this.service.updateAgency(user, agencyId, body); }
  @Post('people/:id/reset-password') resetPersonPassword(@Param('id') id: string, @CurrentUser() user: any) { return this.service.resetPersonPassword(user, id); }
  @Patch('people/:id') updatePerson(@Param('id') id: string, @Body() body: any, @CurrentUser() user: any) { return this.service.updatePlatformPerson(user, id, body); }
  @Post('agencies') createAgency(@Body() body: any, @CurrentUser() user: any) { return this.service.createAgency(user, body); }
  @Post('agencies/:agencyId/logo')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('logo', { storage: memoryStorage(), limits: { fileSize: 3 * 1024 * 1024 }, fileFilter: (_req, file, cb) => file.mimetype.startsWith('image/') ? cb(null, true) : cb(new BadRequestException('Only image files are allowed') as any, false) }))
  uploadAgencyLogo(@Param('agencyId') agencyId: string, @UploadedFile() file: Express.Multer.File, @CurrentUser() user: any) { return this.service.uploadAgencyLogo(user, agencyId, file); }
  @Post('agencies/:agencyId/users') createAgencyUser(@Param('agencyId') agencyId: string, @Body() body: any, @CurrentUser() user: any) { return this.service.createAgencyUser(user, agencyId, body); }
  @Get('agencies/:agencyId/custom-fields') customFields(@Param('agencyId') agencyId: string, @CurrentUser() user: any) { return this.service.listCustomFields(user, agencyId); }
  @Post('agencies/:agencyId/custom-fields') createCustomField(@Param('agencyId') agencyId: string, @Body() body: any, @CurrentUser() user: any) { return this.service.createCustomField(user, agencyId, body || {}); }
  @Patch('custom-fields/:id') updateCustomField(@Param('id') id: string, @Body() body: any, @CurrentUser() user: any) { return this.service.updateCustomField(user, id, body || {}); }
  @Delete('custom-fields/:id') deleteCustomField(@Param('id') id: string, @CurrentUser() user: any) { return this.service.deleteCustomField(user, id); }
  @Get('locations') locations(@CurrentUser() user: any) { return this.service.locations(user); }
  @Patch('locations/:id/shared') setLocationShared(@Param('id') id: string, @Body('isShared') isShared: boolean, @CurrentUser() user: any) { return this.service.setLocationShared(user, id, !!isShared); }
  @Get('gates') gates(@CurrentUser() user: any) { return this.service.gates(user); }
}
