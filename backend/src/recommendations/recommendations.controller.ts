import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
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
  recommend(@Body() body: unknown) {
    return this.recommendations.recommend(body);
  }

  @Get('tours/:id')
  getTour(@Param('id') id: string) {
    return this.recommendations.getTour(id);
  }
}
