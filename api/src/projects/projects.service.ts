import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Project, ProjectStatus } from './project.entity';
import { CreateProjectDto, QueryProjectDto } from './dto/project.dto';

export const MAX_PROJECTS_PER_USER = 1;

@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(Project)
    private projectsRepository: Repository<Project>,
  ) {}

  async create(createProjectDto: CreateProjectDto, userId?: string): Promise<Project> {
    if (userId) {
      const existingCount = await this.projectsRepository.count({ where: { userId } });
      if (existingCount >= MAX_PROJECTS_PER_USER) {
        throw new BadRequestException(
          `Таны аккаунт дээр зөвшөөрөгдөх төслийн лимит (${MAX_PROJECTS_PER_USER}) хүрсэн байна. Нэмэлт төсөл нийтлэх бол манай харилцагчийн албатай холбогдоно уу (+976 8976-7700).`,
        );
      }
    }

    const project = this.projectsRepository.create({
      ...createProjectDto,
      userId,
      status: createProjectDto.status || ProjectStatus.CONSTRUCTING,
      paymentTerms: createProjectDto.paymentTerms || [],
      specialOffers: createProjectDto.specialOffers || [],
      amenities: createProjectDto.amenities || [],
      galleryImages: createProjectDto.galleryImages || [],
      floorPlans: createProjectDto.floorPlans || [],
      reels: createProjectDto.reels || [],
    });
    return this.projectsRepository.save(project);
  }

  async findByUser(userId: string): Promise<Project[]> {
    if (!userId) return [];
    return this.projectsRepository.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
  }

  async findAll(query: QueryProjectDto) {
    const qb = this.projectsRepository.createQueryBuilder('project');

    if (query.search && query.search.trim()) {
      const search = `%${query.search.trim()}%`;
      qb.andWhere(
        '(project.name ILIKE :search OR project.developerName ILIKE :search OR project.tagline ILIKE :search OR project.description ILIKE :search OR project.district ILIKE :search OR project.khoroo ILIKE :search OR project.addressDetail ILIKE :search)',
        { search },
      );
    }

    if (query.district && query.district !== 'Бүгд' && query.district !== 'All') {
      qb.andWhere('project.district ILIKE :district', { district: `%${query.district}%` });
    }

    if (query.status && query.status !== 'ALL') {
      qb.andWhere('project.status = :status', { status: query.status });
    }

    if (query.minPricePerSqm !== undefined && query.minPricePerSqm !== null && !isNaN(Number(query.minPricePerSqm))) {
      qb.andWhere('project.minPricePerSqm >= :minPricePerSqm', { minPricePerSqm: Number(query.minPricePerSqm) });
    }

    if (query.maxPricePerSqm !== undefined && query.maxPricePerSqm !== null && !isNaN(Number(query.maxPricePerSqm))) {
      qb.andWhere('project.minPricePerSqm <= :maxPricePerSqm', { maxPricePerSqm: Number(query.maxPricePerSqm) });
    }

    if (query.minPrice !== undefined && query.minPrice !== null && !isNaN(Number(query.minPrice))) {
      qb.andWhere('project.startingPrice >= :minPrice', { minPrice: Number(query.minPrice) });
    }

    if (query.maxPrice !== undefined && query.maxPrice !== null && !isNaN(Number(query.maxPrice))) {
      qb.andWhere('project.startingPrice <= :maxPrice', { maxPrice: Number(query.maxPrice) });
    }

    if (String(query.has3dTour) === 'true') {
      qb.andWhere("project.tour3dUrl IS NOT NULL AND project.tour3dUrl != ''");
    }

    if (String(query.has6PercentLoan) === 'true') {
      qb.andWhere("(project.paymentTerms ILIKE '%6%%' OR project.paymentTerms ILIKE '%Ипотек%')");
    }

    qb.orderBy('project.isFeatured', 'DESC');
    qb.addOrderBy('project.createdAt', 'DESC');

    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 20;
    const skip = (page - 1) * limit;

    qb.skip(skip).take(limit);

    const [items, total] = await qb.getManyAndCount();

    return {
      items,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string): Promise<Project> {
    const project = await this.projectsRepository.findOne({ where: { id } });
    if (!project) {
      throw new NotFoundException('Төсөл олдсонгүй');
    }
    // Increment view count
    await this.projectsRepository.increment({ id }, 'viewsCount', 1);
    return project;
  }

  async update(id: string, updateProjectDto: Partial<CreateProjectDto>, userId?: string): Promise<Project> {
    const project = await this.findOne(id);
    if (project.userId && userId && project.userId !== userId) {
      throw new ForbiddenException('Та энэ төслийн эзэмшигч биш байна.');
    }
    if (!project.userId && userId) {
      project.userId = userId;
    }
    Object.assign(project, updateProjectDto);
    return this.projectsRepository.save(project);
  }

  async remove(id: string, userId?: string): Promise<void> {
    const project = await this.findOne(id);
    if (project.userId && userId && project.userId !== userId) {
      throw new ForbiddenException('Та энэ төслийн эзэмшигч биш байна.');
    }
    await this.projectsRepository.remove(project);
  }

  async seedDemoProjectsIfEmpty() {
    const existing = await this.projectsRepository.find();
    const existingNames = new Set(existing.map((p) => p.name.trim().toLowerCase()));

    if (existing.length > 0) {
      // If existing demo projects don't have reels, enrich them
      for (const p of existing) {
        let changed = false;
        if (!p.videoUrl) {
          p.videoUrl = p.name.includes('Sky')
            ? 'https://assets.mixkit.co/videos/preview/mixkit-modern-apartment-interior-with-plants-41617-large.mp4'
            : 'https://assets.mixkit.co/videos/preview/mixkit-living-room-with-a-modern-interior-41618-large.mp4';
          changed = true;
        }
        if (!p.reels || p.reels.length === 0) {
          p.reels = [
            {
              title: `${p.name} — Пентхаус үзлэг & Панорама`,
              videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-modern-apartment-interior-with-plants-41617-large.mp4',
              thumbnailUrl: p.coverImage,
              durationSeconds: 15,
            },
            {
              title: `${p.name} — Хотхоны тохижилт & Ногоон төгөл`,
              videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-living-room-with-a-modern-interior-41618-large.mp4',
              thumbnailUrl: p.galleryImages?.[0] || p.coverImage,
              durationSeconds: 20,
            },
            {
              title: `${p.name} — Мастер унтлагын өрөө & Ухаалаг систем`,
              videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-white-kitchen-counter-with-appliances-41619-large.mp4',
              thumbnailUrl: p.galleryImages?.[1] || p.coverImage,
              durationSeconds: 18,
            },
          ];
          changed = true;
        }
        if (changed) {
          await this.projectsRepository.save(p);
        }
      }
    }

    const demoProjects: Partial<Project>[] = [
      {
        name: 'River Garden II Residence',
        developerName: 'Эко Констракшн ХХК',
        tagline: 'Хатан Туул голын хөвөөнд сүндэрлэх 5 одтой тансаг зэрэглэлийн хотхон',
        description: 'River Garden II хотхон нь Улаанбаатар хотын хамгийн цэнгэг агаартай бүс Хан-Уул дүүрэгт байрлах бөгөөд ногоон байгууламж, 3D аялал, ухаалаг смарт гэрийн системээр бүрэн тоноглогдсон.',
        status: ProjectStatus.READY_TO_MOVE,
        completionYearQuarter: 'Ашиглалтад орсон',
        city: 'Улаанбаатар',
        district: 'Хан-Уул',
        khoroo: '11-р хороо',
        addressDetail: 'Маршалын гүүрний баруун урд талд, Туул голын эрэг дээр',
        latitude: 47.8864,
        longitude: 106.9056,
        salesPhone: '7711-8899, 9911-0022',
        salesEmail: 'sales@rivergarden.mn',
        websiteUrl: 'https://vmax.mn',
        facebookPageUrl: 'https://facebook.com/rivergarden.mn',
        instagramHandle: 'https://instagram.com/rivergarden_official',
        viberOrTelegramUrl: 'https://t.me/vmax_properties',
        minPricePerSqm: 4200000,
        maxPricePerSqm: 5500000,
        startingPrice: 280000000,
        paymentTerms: ['Банкны 6% зээл', 'Компанийн 3 жилийн хувь лизинг', 'Урьдчилгаа 20%', 'Бартер (Автомашин)'],
        specialOffers: ['Гал тогооны тавилга 100% бэлгэнд', 'Урьдчилгаа 50% төлөөд 5% хөнгөлөлт'],
        amenities: ['🌳 Ногоон байгууламж 70%', '🏊 Дотор усан бассейн', '🛡️ 24/7 харуул хамгаалалт', '⚡ Смарт систем', '🏫 Сургууль, цэцэрлэгт ойр'],
        tour3dUrl: 'https://my.matterport.com/show/?m=JGPnGQ6hosj&play=1',
        videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-living-room-with-a-modern-interior-41618-large.mp4',
        coverImage: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80',
        galleryImages: [
          'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80',
          'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80',
          'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80',
        ],
        reels: [
          {
            title: 'River Garden II — Тансаг орчин & Загварын байр',
            videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-living-room-with-a-modern-interior-41618-large.mp4',
            thumbnailUrl: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=600&q=80',
            durationSeconds: 15,
          },
          {
            title: 'Хүүхдийн эко тоглоомын талбай & Усан бассейн',
            videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-white-kitchen-counter-with-appliances-41619-large.mp4',
            thumbnailUrl: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=600&q=80',
            durationSeconds: 20,
          },
        ],
        floorPlans: [
          {
            title: '2 өрөө — А загвар',
            rooms: 2,
            areaSqm: 58.5,
            pricePerSqm: 4200000,
            startingPrice: 245700000,
            image2dUrl: 'https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=800&q=80',
            availableCount: 4,
            description: 'Мастер унтлагын өрөөтэй, наран тал руу харсан цонхтой тав тухтай зохион байгуулалт.',
          },
          {
            title: '3 өрөө — Luxury B загвар',
            rooms: 3,
            areaSqm: 88.2,
            pricePerSqm: 4400000,
            startingPrice: 388080000,
            image2dUrl: 'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=800&q=80',
            availableCount: 2,
            description: '2 ариун цэврийн өрөө, хувцасны өрөө, өргөн уудам зочны өрөөтэй.',
          },
        ],
        isFeatured: true,
      },
      {
        name: 'Sky Garden Residence Tower',
        developerName: 'Мандала Проперти ХХК',
        tagline: 'Ирээдүйг тодорхойлох өндөр зэрэглэлийн бизнес орон сууц',
        description: 'Үзэмжит Зайсан толгой болон Их тэнгэрийн аманд байрлах тансаг шийдэл. Дэлхийн тэргүүлэгч брэндүүдийн тоноглолтой.',
        status: ProjectStatus.CONSTRUCTING,
        completionYearQuarter: '2026 Q4',
        city: 'Улаанбаатар',
        district: 'Хан-Уул',
        khoroo: '15-р хороо',
        addressDetail: 'Хүүхдийн паркийн урд, Нарны зам дагуу',
        latitude: 47.9124,
        longitude: 106.9206,
        salesPhone: '7788-9900, 8800-1122',
        salesEmail: 'info@skygarden.mn',
        websiteUrl: 'https://vmax.mn',
        facebookPageUrl: 'https://facebook.com/skygarden.residence',
        instagramHandle: 'https://instagram.com/skygarden_tower',
        viberOrTelegramUrl: 'https://t.me/vmax_properties',
        minPricePerSqm: 3800000,
        maxPricePerSqm: 4900000,
        startingPrice: 190000000,
        paymentTerms: ['Банкны 6% зээл', 'Урьдчилгаа 15%', 'Хувь лизинг 5 жил', 'Бартер сонсоно'],
        specialOffers: ['Эрт захиалгын 7% хөнгөлөлт', 'Дулаан зогсоол 50% хямдрал'],
        amenities: ['🏋️ Фитнесс клуб', '🚗 2 давхар дулаан зогсоол', '🧸 Дотор тоглоомын төв', '🛡️ Царай таних систем'],
        tour3dUrl: 'https://my.matterport.com/show/?m=JGPnGQ6hosj&play=1',
        videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-modern-apartment-interior-with-plants-41617-large.mp4',
        coverImage: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80',
        galleryImages: [
          'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80',
          'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=80',
        ],
        reels: [
          {
            title: 'Sky Garden Tower — Пентхаус панорама тойм',
            videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-modern-apartment-interior-with-plants-41617-large.mp4',
            thumbnailUrl: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=600&q=80',
            durationSeconds: 15,
          },
          {
            title: 'Ухаалаг интерьер шийдэл & Фитнесс төв',
            videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-living-room-with-a-modern-interior-41618-large.mp4',
            thumbnailUrl: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=600&q=80',
            durationSeconds: 22,
          },
        ],
        floorPlans: [
          {
            title: '1 өрөө Studio',
            rooms: 1,
            areaSqm: 42.0,
            pricePerSqm: 3800000,
            startingPrice: 159600000,
            image2dUrl: 'https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=800&q=80',
            availableCount: 7,
          },
          {
            title: '2 өрөө Cozy',
            rooms: 2,
            areaSqm: 63.5,
            pricePerSqm: 3900000,
            startingPrice: 247650000,
            image2dUrl: 'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=800&q=80',
            availableCount: 5,
          },
        ],
        isFeatured: true,
      },
      {
        name: 'PEACE GARDEN RESIDENCE 1',
        developerName: 'Лаплас Бюлдинг ХХК',
        tagline: 'Сансарт байрлах стандарт ангиллын төмөр бетон цутгамал орон сууц',
        description:
          'Стандарт ангиллын төмөр бетон цутгамал орон сууц. 1-р давхартаа үйлчилгээний талбай (дэлгүүр, үсчин, эмийн сан), гадна болон дотор зогсоол, ногоон байгууламж, хүүхдийн тоглоомын талбайтай. Барилгын ажил 2026 оны 5-р сарын 22-нд эхэлсэн.',
        status: ProjectStatus.CONSTRUCTING,
        completionYearQuarter: '2027 Q1',
        city: 'Улаанбаатар',
        district: 'Баянзүрх',
        khoroo: '2-р хороо',
        addressDetail: 'Сансарын аюулгүй тойргийн хойно, Манба Дацан хийдийн урд',
        latitude: 47.9212,
        longitude: 106.9435,
        salesPhone: '7000-5550, 8610-5550',
        websiteUrl: 'https://www.unegui.mn/new-buildings/210-peace-garden-residence-1/',
        paymentTerms: ['Урьдчилгаа 50%', 'Ногоон зээл', 'Бэлэн төлөлтийн хөнгөлөлт'],
        specialOffers: ['Эрт захиалгын бэлэн төлөлтийн хөнгөлөлт'],
        amenities: ['🌳 Ногоон байгууламж', '🧸 Хүүхдийн тоглоомын талбай', '🚗 Гадна болон дотор зогсоол', '🏪 1-р давхрын үйлчилгээний талбай'],
        coverImage: 'https://cdn1.unegui.mn/media/cache1/9d/d0/9dd0515a8248de1e694bce855934f69a.webp',
        galleryImages: [
          'https://cdn1.unegui.mn/media/cache1/e5/50/e5508b257a6955d50ae55426a5632c78.webp',
          'https://cdn1.unegui.mn/media/cache1/e0/52/e0523c157a18c6956e29cc2065cf39ba.webp',
          'https://cdn1.unegui.mn/media/cache1/f7/3f/f73f466d765cd288fa512c4cc086282d.webp',
          'https://cdn1.unegui.mn/media/cache1/6e/1e/6e1e03442198c848b8df538f859f0e34.webp',
          'https://cdn1.unegui.mn/media/cache1/7e/ce/7ecec8999a4712f5bba6d3b8bbf13fa4.webp',
        ],
        floorPlans: [
          {
            title: '2 өрөө — 35.94 м²',
            rooms: 2,
            areaSqm: 35.94,
            startingPrice: 0,
            image2dUrl: 'https://cdn1.unegui.mn/media/cache1/6e/1e/6e1e03442198c848b8df538f859f0e34.webp',
          },
          {
            title: '2 өрөө — 55.61 м²',
            rooms: 2,
            areaSqm: 55.61,
            startingPrice: 0,
            image2dUrl: 'https://cdn1.unegui.mn/media/cache1/7e/ce/7ecec8999a4712f5bba6d3b8bbf13fa4.webp',
          },
          {
            title: '3 өрөө — 80.96 м²',
            rooms: 3,
            areaSqm: 80.96,
            startingPrice: 0,
            image2dUrl: 'https://cdn1.unegui.mn/media/cache1/f7/3f/f73f466d765cd288fa512c4cc086282d.webp',
          },
        ],
        isFeatured: false,
      },
      {
        name: 'Vera Residence',
        developerName: 'Ривер Скай (Ehlel Group)',
        tagline: 'Металл шилэн фасадтай 16 давхар бүрэн цутгамал орон сууц',
        description:
          '2 блок 16 давхар 150 айлын бүрэн цутгамал, металл шилэн фасадтай орон сууц. В1 дулаан зогсоол, F1 худалдаа үйлчилгээ, автомашингүй тоглоомын талбай, агуулахтай; 24–30 сарын хүүгүй хувь лизинг болон автомашины бартертэй.',
        status: ProjectStatus.CONSTRUCTING,
        completionYearQuarter: '2028 Q1',
        city: 'Улаанбаатар',
        district: 'Баянзүрх',
        khoroo: '37-р хороо',
        addressDetail: 'Монгол-Япон эмнэлгийн баруун урд, 147-р сургуулийн дэргэд',
        latitude: 47.9089,
        longitude: 106.9822,
        salesPhone: '8500-7712',
        websiteUrl: 'https://www.unegui.mn/new-buildings/206-vera-residence/',
        minPricePerSqm: 3500000,
        maxPricePerSqm: 4100000,
        startingPrice: 123090000,
        paymentTerms: ['100% бэлэн 3.5 сая/м²', 'Урьдчилгаа 50% (3.9 сая/м²)', 'Урьдчилгаа 30% (4.1 сая/м²)', '24–30 сарын хүүгүй хувь лизинг', 'Бартер (Автомашин)'],
        specialOffers: ['24–30 сарын хүүгүй хувь лизинг'],
        amenities: ['🚗 B1 дулаан зогсоол', '🏪 F1 худалдаа үйлчилгээ', '🧸 Автомашингүй тоглоомын талбай', '📦 Агуулахын өрөө'],
        coverImage: 'https://cdn1.unegui.mn/media/cache1/3a/74/3a74c995b7114a46053083c78efd9a40.webp',
        galleryImages: [
          'https://cdn1.unegui.mn/media/cache1/5e/34/5e3482e8f8e20ca740f57828a5355ac7.webp',
          'https://cdn1.unegui.mn/media/cache1/fc/ab/fcabeff7abe11bd506bc87c96a778c4e.webp',
          'https://cdn1.unegui.mn/media/cache1/a2/89/a289b970c8eeaab3ad1263cece53b73a.webp',
          'https://cdn1.unegui.mn/media/cache1/79/9f/799fb2c66f57c65179a0475b1a589f66.webp',
        ],
        floorPlans: [
          {
            title: '2 өрөө — 35.1 м²',
            rooms: 2,
            areaSqm: 35.1,
            pricePerSqm: 3500000,
            startingPrice: 123090000,
            image2dUrl: 'https://cdn1.unegui.mn/media/cache1/fc/ab/fcabeff7abe11bd506bc87c96a778c4e.webp',
          },
          {
            title: '2 өрөө — 47.4 м²',
            rooms: 2,
            areaSqm: 47.4,
            pricePerSqm: 3500000,
            startingPrice: 165940000,
            image2dUrl: 'https://cdn1.unegui.mn/media/cache1/a2/89/a289b970c8eeaab3ad1263cece53b73a.webp',
          },
          {
            title: '2 өрөө — 54.6 м²',
            rooms: 2,
            areaSqm: 54.6,
            pricePerSqm: 3500000,
            startingPrice: 191310000,
            image2dUrl: 'https://cdn1.unegui.mn/media/cache1/79/9f/799fb2c66f57c65179a0475b1a589f66.webp',
          },
        ],
        isFeatured: true,
      },
      {
        name: 'Galaxy Complex',
        developerName: 'Арвин Зайсан ХХК',
        tagline: 'Зайсанд байрлах спорт, үйлчилгээ, орон сууцны цогцолбор',
        description:
          '3 блокоос бүрдсэн 158 айлын төмөр бетон цутгамал орон сууц, худалдаа үйлчилгээ, спорт комплекс. Усан бассейн, фитнес, боулинг клуб, эмнэлэг, event hall, 1 га тоглоомын талбай, гаднаа 350 болон дотроо 1000 дулаан зогсоолтой.',
        status: ProjectStatus.READY_TO_MOVE,
        completionYearQuarter: 'Ашиглалтад орсон (2025)',
        city: 'Улаанбаатар',
        district: 'Хан-Уул',
        khoroo: '11-р хороо',
        addressDetail: 'Зайсан, Голден Будда цогцолборын орчим',
        latitude: 47.8885,
        longitude: 106.9125,
        salesPhone: '7570-1101',
        websiteUrl: 'https://www.unegui.mn/new-buildings/8-galaxy-complex/',
        minPricePerSqm: 5980000,
        maxPricePerSqm: 6250000,
        startingPrice: 260840000,
        paymentTerms: ['Бэлэн төлөлт', 'Банкны зээл'],
        specialOffers: ['Нүүж ороход бэлэн'],
        amenities: ['🏊 Усан бассейн', '🏋️ Фитнес & Боулинг клуб', '🧸 1 га тоглоомын талбай', '🚗 1000 дулаан зогсоол', '🏥 Эмнэлэг & Event Hall'],
        coverImage: 'https://cdn1.unegui.mn/media/cache1/13/27/13274abf5e00823736492bac0fe369d3.webp',
        galleryImages: [
          'https://cdn1.unegui.mn/media/cache1/70/2c/702c45460e934202ba7a731a22387223.webp',
          'https://cdn1.unegui.mn/media/cache1/04/ed/04ed39cfae492f92f3de8bdf1020cea8.webp',
          'https://cdn1.unegui.mn/media/cache1/74/e0/74e0aab41ca56706cf2a1df632486a9c.webp',
          'https://cdn1.unegui.mn/media/cache1/26/92/2692f031337add7f23bc29155990a4dc.webp',
        ],
        floorPlans: [
          {
            title: '2 өрөө — 64 м²',
            rooms: 2,
            areaSqm: 64,
            pricePerSqm: 6118000,
            startingPrice: 391550000,
            image2dUrl: 'https://cdn1.unegui.mn/media/cache1/04/ed/04ed39cfae492f92f3de8bdf1020cea8.webp',
          },
          {
            title: '3 өрөө — 85 м²',
            rooms: 3,
            areaSqm: 85,
            pricePerSqm: 5980000,
            startingPrice: 508300000,
            image2dUrl: 'https://cdn1.unegui.mn/media/cache1/74/e0/74e0aab41ca56706cf2a1df632486a9c.webp',
          },
        ],
        isFeatured: true,
      },
      {
        name: 'BOGD VIEW Residence',
        developerName: 'Эн Ти Эм ХХК',
        tagline: 'Богд Хан уулын хойд бэлд байрлах цогцолбор хотхон',
        description:
          '16 давхар 4 блок төмөр бетон цутгамал орон сууц, худалдаа үйлчилгээний талбай бүхий хотхон. 24/7 харуул хамгаалалт, газар доорх дулаан зогсоол, тоглоомын талбай, ногоон байгууламжтай, газар хөдлөлтийн 8 баллд тэсвэртэй.',
        status: ProjectStatus.READY_TO_MOVE,
        completionYearQuarter: 'Ашиглалтад орсон (2025)',
        city: 'Улаанбаатар',
        district: 'Хан-Уул',
        khoroo: '24-р хороо',
        addressDetail: 'Богд Хан уулын хойд бэлд',
        latitude: 47.8712,
        longitude: 106.8542,
        salesPhone: '7272-1199',
        websiteUrl: 'https://www.unegui.mn/new-buildings/14-bogd-view-residence/',
        minPricePerSqm: 3700000,
        maxPricePerSqm: 3700000,
        startingPrice: 177600000,
        paymentTerms: ['Банкны 6% зээл', 'Бэлэн төлөлт'],
        specialOffers: ['Газар хөдлөлтийн 8 баллд тэсвэртэй цутгамал хийц'],
        amenities: ['🛡️ 24/7 харуул хамгаалалт', '🚗 Газар доорх дулаан зогсоол', '🌳 Ногоон байгууламж', '🧸 Хүүхдийн тоглоомын талбай'],
        coverImage: 'https://cdn1.unegui.mn/media/cache1/39/0c/390cf96a0a03976363afdf06b7330d5f.webp',
        galleryImages: [
          'https://cdn1.unegui.mn/media/cache1/f0/52/f052db71b4ab932eba6e3f389ed7e647.webp',
          'https://cdn1.unegui.mn/media/cache1/50/4c/504c307e05a180ed2c5b970f7cf5f85c.webp',
          'https://cdn1.unegui.mn/media/cache1/f1/4f/f14f37de180f6fccd4f1077d88de4885.webp',
          'https://cdn1.unegui.mn/media/cache1/48/18/4818e3004959b093642e586885ec9dc2.webp',
        ],
        floorPlans: [
          {
            title: '2 өрөө — 48 м²',
            rooms: 2,
            areaSqm: 48,
            pricePerSqm: 3700000,
            startingPrice: 177600000,
            image2dUrl: 'https://cdn1.unegui.mn/media/cache1/50/4c/504c307e05a180ed2c5b970f7cf5f85c.webp',
          },
          {
            title: '3 өрөө — 82 м²',
            rooms: 3,
            areaSqm: 82,
            pricePerSqm: 3700000,
            startingPrice: 303400000,
            image2dUrl: 'https://cdn1.unegui.mn/media/cache1/f1/4f/f14f37de180f6fccd4f1077d88de4885.webp',
          },
        ],
        isFeatured: false,
      },
      {
        name: 'Rio Residence',
        developerName: 'ASTRA Construction',
        tagline: 'Яармаг–Зайсан гүүрний дунд, Хатан Туулын хөвөөнд',
        description:
          'Бүрэн цутгамал 335 айлын металл фасадтай орон сууцны хотхон. 2 давхар дулаан болон ил зогсоол, автомашингүй тоглоомын талбай, Europlast цонх, вакум хаалттай тагттай, Туул гол болон Мишээл хүрээлэнтэй ойр.',
        status: ProjectStatus.READY_TO_MOVE,
        completionYearQuarter: 'Ашиглалтад орсон (2025 Q3)',
        city: 'Улаанбаатар',
        district: 'Хан-Уул',
        khoroo: '20-р хороо',
        addressDetail: 'Яармаг–Зайсан гүүр хооронд, Хатан Туулын хөвөөнд',
        latitude: 47.8935,
        longitude: 106.8855,
        salesPhone: '9407-4000, 9404-2000',
        websiteUrl: 'https://www.unegui.mn/new-buildings/7-rio-residence/',
        minPricePerSqm: 3900000,
        maxPricePerSqm: 4500000,
        startingPrice: 175500000,
        paymentTerms: ['Банкны 6% зээл', 'Бэлэн төлөлт'],
        specialOffers: ['Мишээл хүрээлэн болон Туул голын эрэгтэй ойр'],
        amenities: ['🚗 2 давхар дулаан зогсоол', '🧸 Автомашингүй тоглоомын талбай', '🪟 Europlast цонх & Вакум тагт'],
        coverImage: 'https://cdn1.unegui.mn/media/cache1/74/fe/74fe0abbffe9836c8e0b64dc88079904.webp',
        galleryImages: [
          'https://cdn1.unegui.mn/media/cache1/f3/8f/f38f08c196e55e43361f15088e75ee47.webp',
          'https://cdn1.unegui.mn/media/cache1/7a/0b/7a0b70ff5a5860105c4799ec27b06e3e.webp',
          'https://cdn1.unegui.mn/media/cache1/22/b6/22b6c894be82c1e3467d15b90f335c58.webp',
          'https://cdn1.unegui.mn/media/cache1/61/b6/61b619868e574d5e2094a9e555a3ffee.webp',
        ],
        floorPlans: [
          {
            title: '2 өрөө — 49 м²',
            rooms: 2,
            areaSqm: 49,
            pricePerSqm: 3900000,
            startingPrice: 191100000,
            image2dUrl: 'https://cdn1.unegui.mn/media/cache1/7a/0b/7a0b70ff5a5860105c4799ec27b06e3e.webp',
          },
          {
            title: '3 өрөө — 78 м²',
            rooms: 3,
            areaSqm: 78,
            pricePerSqm: 3900000,
            startingPrice: 304200000,
            image2dUrl: 'https://cdn1.unegui.mn/media/cache1/22/b6/22b6c894be82c1e3467d15b90f335c58.webp',
          },
        ],
        isFeatured: false,
      },
      {
        name: 'Hills Town',
        developerName: 'Уран-Хан Констракшн',
        tagline: 'Хүүгүй хувь лизингтэй 550 айлын бүрэн цутгамал хороолол',
        description:
          '550 айлын 4 блок бүрэн цутгамал орон сууцны цогцолбор хороолол. Автомашингүй тоглоомын талбай, сургууль цэцэрлэг, 94 дулаан болон 250 ил зогсоолтой, 2–3 жилийн хүүгүй хувь лизинг ба автомашин бартертай.',
        status: ProjectStatus.CONSTRUCTING,
        completionYearQuarter: '2028 Q3 (D Block)',
        city: 'Улаанбаатар',
        district: 'Чингэлтэй',
        khoroo: '8-р хороо',
        addressDetail: 'Монголын үндэсний телевизийн зүүн талд',
        latitude: 47.9345,
        longitude: 106.8925,
        salesPhone: '9611-1256',
        websiteUrl: 'https://www.unegui.mn/new-buildings/140-hills-town/',
        minPricePerSqm: 2600000,
        maxPricePerSqm: 3150000,
        startingPrice: 91780000,
        paymentTerms: ['Бэлэн төлөлт 2.6 сая/м²', '2–3 жилийн хүүгүй хувь лизинг', 'Бартер (Автомашин)'],
        specialOffers: ['2–3 жилийн хүүгүй хувь лизинг'],
        amenities: ['🏫 Сургууль, цэцэрлэг', '🧸 Автомашингүй тоглоомын талбай', '🚗 94 дулаан & 250 ил зогсоол'],
        coverImage: 'https://cdn1.unegui.mn/media/cache1/09/07/090752a0696318cc5608e7f422d1ef42.webp',
        galleryImages: [
          'https://cdn1.unegui.mn/media/cache1/6d/8d/6d8d4b4ff9f40fc9c28b6d46f397cb51.webp',
          'https://cdn1.unegui.mn/media/cache1/e3/93/e3938c5c75baae42800e5f800db12c72.webp',
          'https://cdn1.unegui.mn/media/cache1/81/90/8190b1774a276cccabe46fa019c34f81.webp',
        ],
        floorPlans: [],
        isFeatured: false,
      },
      {
        name: 'Мон Л Стандарт апартмент',
        developerName: 'Эрчимт Цамхаг ХХК',
        tagline: 'Монелийн уулзварт байрлах шилэн фасадтай 15 давхар орон сууц',
        description:
          '15 давхар, 146 айлын төмөр бетон цутгамал орон сууц. 3 давхар шил, ганжуулсан шилэн фасад, 4 лифт, 69 болон 97-р улсын сургууль, автобусны буудлаас 50 м зайтай, 2–3 өрөөний (43.47–69.97 м²) сонголттой.',
        status: ProjectStatus.READY_TO_MOVE,
        completionYearQuarter: 'Ашиглалтад орсон (2025)',
        city: 'Улаанбаатар',
        district: 'Баянзүрх',
        khoroo: '31-р хороо',
        addressDetail: 'Монелийн уулзварын баруун хойно',
        latitude: 47.9265,
        longitude: 106.9685,
        salesPhone: '8805-2535',
        websiteUrl: 'https://www.unegui.mn/new-buildings/90-mon-l-standart-apartment/',
        minPricePerSqm: 3000000,
        maxPricePerSqm: 3500000,
        startingPrice: 130410000,
        paymentTerms: ['100% бэлэн 3.0 сая/м²', 'Урьдчилгаа 50% (3.3 сая/м²)', 'Урьдчилгаа 30% (3.5 сая/м²)'],
        specialOffers: ['Улсын сургууль, автобусны буудлаас 50 м зайтай'],
        amenities: ['🏢 Ганжуулсан 3 давхар шилэн фасад', '🛗 4 лифт', '🏫 69 ба 97-р улсын сургууль ойр'],
        coverImage: 'https://cdn1.unegui.mn/media/cache1/4e/72/4e7233f5d8c064f14150f155b4bda1d1.webp',
        galleryImages: [
          'https://cdn1.unegui.mn/media/cache1/7c/38/7c389b1fa643ecf7798d28ba6700dea0.webp',
          'https://cdn1.unegui.mn/media/cache1/f6/82/f68248700d7b84e6bf2b738cbcd22140.webp',
          'https://cdn1.unegui.mn/media/cache1/0f/0b/0f0bc88d678e52903ac0d19037df503c.webp',
        ],
        floorPlans: [
          {
            title: '2 өрөө — 43.47 м²',
            rooms: 2,
            areaSqm: 43.47,
            pricePerSqm: 3000000,
            startingPrice: 130410000,
            image2dUrl: 'https://cdn1.unegui.mn/media/cache1/f6/82/f68248700d7b84e6bf2b738cbcd22140.webp',
          },
          {
            title: '3 өрөө — 67.41 м²',
            rooms: 3,
            areaSqm: 67.41,
            pricePerSqm: 3000000,
            startingPrice: 202230000,
            image2dUrl: 'https://cdn1.unegui.mn/media/cache1/0f/0b/0f0bc88d678e52903ac0d19037df503c.webp',
          },
        ],
        isFeatured: false,
      },
      {
        name: 'OYUT residence',
        developerName: 'Машид-Ашид ХХК',
        tagline: 'Эрдэнэт хотын 8 блок 877 айлын жишиг цогцолбор',
        description:
          'Эрдэнэт хотод хэрэгжиж буй 8 блок 877 айлын бүрэн цутгамал орон сууц, үйлчилгээ болон энтертайнмент төв, цэцэрлэг, зочид буудлын цогцолбор. 50 жилийн баталгаатай металл фасад, 3 давхар ганжуулсан шилтэй цонх, хажуудаа 1000 хүүхдийн улсын сургуультай.',
        status: ProjectStatus.CONSTRUCTING,
        completionYearQuarter: '2027',
        city: 'Эрдэнэт (Орхон)',
        district: 'Орхон',
        khoroo: '2-р хороолол',
        addressDetail: 'Эрдэнэт хот, 2-р хороолол',
        latitude: 49.0278,
        longitude: 104.0445,
        salesPhone: '9489-3223',
        websiteUrl: 'https://www.unegui.mn/new-buildings/199-oyut-residence/',
        minPricePerSqm: 5200000,
        maxPricePerSqm: 5200000,
        startingPrice: 228120000,
        paymentTerms: ['Бэлэн төлөлт', 'Хувь лизинг'],
        specialOffers: ['50 жилийн баталгаатай металл фасад'],
        amenities: ['🏫 1000 хүүхдийн улсын сургууль', '🏨 Зочид буудал & Энтертайнмент төв', '🧸 Цэцэрлэг'],
        coverImage: 'https://cdn1.unegui.mn/media/cache1/6d/f8/6df8ab47627f381a8db13d3a0131a24c.webp',
        galleryImages: [
          'https://cdn1.unegui.mn/media/cache1/40/55/4055610d3ed7fa7d8d2435c7f6ececbd.webp',
          'https://cdn1.unegui.mn/media/cache1/c9/13/c913358bafb16ca18384b86a3e456c61.webp',
          'https://cdn1.unegui.mn/media/cache1/0f/fc/0ffc4fa4bec51d6333f359677f57517c.webp',
        ],
        floorPlans: [
          {
            title: '2 өрөө — 43.87 м²',
            rooms: 2,
            areaSqm: 43.87,
            pricePerSqm: 5200000,
            startingPrice: 228120000,
            image2dUrl: 'https://cdn1.unegui.mn/media/cache1/c9/13/c913358bafb16ca18384b86a3e456c61.webp',
          },
          {
            title: '4 өрөө — 95.13 м²',
            rooms: 4,
            areaSqm: 95.13,
            pricePerSqm: 5200000,
            startingPrice: 494680000,
            image2dUrl: 'https://cdn1.unegui.mn/media/cache1/0f/fc/0ffc4fa4bec51d6333f359677f57517c.webp',
          },
        ],
        isFeatured: false,
      },
      {
        name: 'R Tower',
        developerName: 'Санк ХХК',
        tagline: 'Хотын төв А бүсийн шилэн фасадтай бизнес оффис, үйлчилгээний цамхаг',
        description:
          'Хотын төв А бүсэд байрлах шилэн фасадтай, анхны 3D дэлгэц, өндөр зэрэглэлийн ресторан, лоунж, кофе шоп, эмнэлэг, эмийн сан бүхий үйлчилгээтэй төмөр бетон цутгамал оффисын барилга.',
        status: ProjectStatus.READY_TO_MOVE,
        completionYearQuarter: 'Ашиглалтад орсон (2025)',
        city: 'Улаанбаатар',
        district: 'Сүхбаатар',
        khoroo: '1-р хороо',
        addressDetail: 'Сүхбаатар дүүрэг, 1-р хороо, Хотын төв А бүс',
        latitude: 47.9165,
        longitude: 106.9175,
        salesPhone: '9911-1449',
        websiteUrl: 'https://www.unegui.mn/new-buildings/173-r-tower/',
        minPricePerSqm: 9000000,
        maxPricePerSqm: 11000000,
        startingPrice: 549000000,
        paymentTerms: ['Бэлэн төлөлт', 'Банкны бизнесийн зээл'],
        specialOffers: ['Анхны 3D гадна дэлгэцтэй бизнес цамхаг'],
        amenities: ['🏢 А бүсийн байршил', '🍽️ Ресторан & Лоунж', '☕ Кофе шоп', '🏥 Эмнэлэг & Эмийн сан'],
        coverImage: 'https://cdn1.unegui.mn/media/cache1/74/2b/742b5de064e3d7f3c30d4613744b2c64.webp',
        galleryImages: [
          'https://cdn1.unegui.mn/media/cache1/93/dd/93dd8cb9315b98a08f9a86d720ad5ffc.webp',
          'https://cdn1.unegui.mn/media/cache1/4f/3a/4f3ac7e3ddb963066879db1d9481b21a.webp',
          'https://cdn1.unegui.mn/media/cache1/a7/8f/a78f40612ec0a5e4dffb6782d4fd94c7.webp',
        ],
        floorPlans: [
          {
            title: 'Оффис талбай — 61 м²',
            rooms: 1,
            areaSqm: 61,
            pricePerSqm: 9000000,
            startingPrice: 549000000,
            image2dUrl: 'https://cdn1.unegui.mn/media/cache1/4f/3a/4f3ac7e3ddb963066879db1d9481b21a.webp',
          },
          {
            title: 'Оффис талбай — 106.5 м²',
            rooms: 2,
            areaSqm: 106.5,
            pricePerSqm: 9000000,
            startingPrice: 958500000,
            image2dUrl: 'https://cdn1.unegui.mn/media/cache1/a7/8f/a78f40612ec0a5e4dffb6782d4fd94c7.webp',
          },
        ],
        isFeatured: true,
      },
    ];

    for (const p of demoProjects) {
      if (!p.name || existingNames.has(p.name.trim().toLowerCase())) {
        continue;
      }
      await this.projectsRepository.save(this.projectsRepository.create(p));
    }
  }
}
