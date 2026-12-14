import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { RecommendationsService } from './recommendations.service.js';

@Controller('api')
export class RecommendationsController {
  constructor(private readonly recommendations: RecommendationsService) {}

  @Get('catalog')
  getCatalog() {
    return this.recommendations.getCatalog();
  }

  @Post('recommendations')
  @HttpCode(HttpStatus.OK)
  recommend(
    @Body() body: unknown,
    @Query('include') include?: string,
    @Query('limit') limit?: string,
  ) {
    return this.recommendations.recommend(
      body,
      include === 'strict-matches',
      limit === 'all',
    );
  }

  @Get('tours/:id')
  getTour(@Param('id') id: string) {
    return this.recommendations.getTour(id);
  }
}
