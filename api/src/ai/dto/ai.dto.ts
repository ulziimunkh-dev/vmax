import { IsString, IsNotEmpty, IsOptional, IsArray, IsNumber } from 'class-validator';

export class AiChatDto {
  @IsString()
  @IsNotEmpty()
  message: string;

  @IsOptional()
  @IsArray()
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
}

export class GenerateDescriptionDto {
  @IsString()
  @IsNotEmpty()
  type: string; // 'SALE' | 'RENT' | 'DAILY_RENT'

  @IsOptional()
  @IsString()
  category?: string; // 'APARTMENT', 'HOUSE', etc.

  @IsOptional()
  @IsString()
  district?: string;

  @IsOptional()
  @IsString()
  khoroo?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsNumber()
  areaSqm: number;

  @IsOptional()
  @IsNumber()
  rooms?: number;

  @IsOptional()
  @IsNumber()
  floor?: number;

  @IsOptional()
  @IsNumber()
  totalFloors?: number;

  @IsOptional()
  @IsNumber()
  price?: number;

  @IsOptional()
  @IsArray()
  highlights?: string[];
}

export class EstimatePriceDto {
  @IsString()
  @IsNotEmpty()
  type: string; // 'SALE' | 'RENT' | 'DAILY_RENT'

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  district?: string;

  @IsOptional()
  @IsString()
  khoroo?: string;

  @IsNumber()
  areaSqm: number;

  @IsOptional()
  @IsNumber()
  rooms?: number;

  @IsOptional()
  @IsNumber()
  price?: number;
}

export class AnalyzeImagesDto {
  @IsArray()
  @IsString({ each: true })
  imageUrls: string[];

  @IsOptional()
  @IsString()
  type?: string;

  @IsOptional()
  @IsString()
  category?: string;
}

export class ModerateListingDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  type?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  district?: string;

  @IsOptional()
  @IsNumber()
  areaSqm?: number;

  @IsOptional()
  @IsNumber()
  price?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  images?: string[];

  @IsOptional()
  @IsString()
  excludeListingId?: string;
}

export class SemanticSearchDto {
  @IsString()
  @IsNotEmpty()
  query: string;

  @IsOptional()
  @IsNumber()
  limit?: number;
}

export class ChatCopilotDto {
  @IsString()
  @IsNotEmpty()
  conversationId: string;

  @IsOptional()
  @IsString()
  draftGoal?: string;
}
