import { Controller, Post, Get, Body, Param, Query, HttpCode, HttpStatus, UseGuards } from '@nestjs/common';
import { AiService } from './ai.service';
import {
  AiChatDto,
  GenerateDescriptionDto,
  EstimatePriceDto,
  AnalyzeImagesDto,
  ModerateListingDto,
  SemanticSearchDto,
  ChatCopilotDto,
} from './dto/ai.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('chat')
  @HttpCode(HttpStatus.OK)
  async chat(@Body() dto: AiChatDto) {
    return this.aiService.chat(dto);
  }

  @Post('generate-description')
  @HttpCode(HttpStatus.OK)
  async generateDescription(@Body() dto: GenerateDescriptionDto) {
    return this.aiService.generateDescription(dto);
  }

  @Post('estimate-price')
  @HttpCode(HttpStatus.OK)
  async estimatePrice(@Body() dto: EstimatePriceDto) {
    return this.aiService.estimatePrice(dto);
  }

  @Post('analyze-images')
  @HttpCode(HttpStatus.OK)
  async analyzeImages(@Body() dto: AnalyzeImagesDto) {
    return this.aiService.analyzeImages(dto);
  }

  @Post('moderate-listing')
  @HttpCode(HttpStatus.OK)
  async moderateListing(@Body() dto: ModerateListingDto) {
    return this.aiService.moderateListing(dto);
  }

  @Post('semantic-search')
  @HttpCode(HttpStatus.OK)
  async semanticSearch(@Body() dto: SemanticSearchDto) {
    return this.aiService.semanticSearch(dto);
  }

  @Get('similar/:id')
  async getSimilarListings(
    @Param('id') id: string,
    @Query('limit') limit?: string,
  ) {
    return this.aiService.getSimilarListings(id, limit ? Number(limit) : 6);
  }

  @UseGuards(JwtAuthGuard)
  @Post('chat-copilot')
  @HttpCode(HttpStatus.OK)
  async chatCopilot(@Body() dto: ChatCopilotDto, @CurrentUser() user: any) {
    return this.aiService.chatCopilot(dto, user);
  }
}
