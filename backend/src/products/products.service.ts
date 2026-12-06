import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../common/services/prisma.service';
import { CreateProductDto, UpdateProductDto } from './dto';
import { productCardInclude } from './product-card.include';

const MAX_PRODUCT_PHOTOS = 12;

function getUniquePhotoUrls(
  thumbnailUrl: string | null | undefined,
  images: Array<{ url: string }> = [],
  variants: Array<{ imageUrl?: string | null }> = [],
) {
  return new Set([
    thumbnailUrl,
    ...images.map((image) => image.url),
    ...variants.map((variant) => variant.imageUrl),
  ].filter((url): url is string => Boolean(url)));
}

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAttributes() {
    return this.prisma.productAttribute.findMany({ orderBy: { sortOrder: 'asc' } });
  }

  async create(createProductDto: CreateProductDto) {
    const {
      sku,
      slug,
      categoryId,
      brandId,
      status,
      isFeatured,
      hasVariants,
      thumbnailUrl,
      weight,
      length,
      width,
      height,
      translations,
      variants,
      images,
      attributes,
    } = createProductDto;

    if (getUniquePhotoUrls(thumbnailUrl, images, variants).size > MAX_PRODUCT_PHOTOS) {
      throw new BadRequestException(`A product can have at most ${MAX_PRODUCT_PHOTOS} photos, including its main and variant photos`);
    }

    // Validation: SKU uniqueness
    const existingSku = await this.prisma.product.findUnique({ where: { sku } });
    if (existingSku) {
      throw new ConflictException(`Product with SKU "${sku}" already exists`);
    }

    // Validation: Slug uniqueness
    const existingSlug = await this.prisma.product.findUnique({ where: { slug } });
    if (existingSlug) {
      throw new ConflictException(`Product with slug "${slug}" already exists`);
    }

    // Validation: Category exists
    const category = await this.prisma.category.findUnique({ where: { id: categoryId } });
    if (!category) {
      throw new NotFoundException(`Category with ID "${categoryId}" not found`);
    }

    // Validation: Brand exists if provided
    if (brandId) {
      const brand = await this.prisma.brand.findUnique({ where: { id: brandId } });
      if (!brand) {
        throw new NotFoundException(`Brand with ID "${brandId}" not found`);
      }
    }

    // Validation: ru and ky translations required
    const locales = translations.map((t: any) => t.locale);
    if (!locales.includes('ru') || !locales.includes('ky')) {
      throw new BadRequestException('Both Russian (ru) and Kyrgyz (ky) translations are required');
    }

    // Validation: Attributes exist
    if (attributes && attributes.length > 0) {
      const attributeIds = attributes.map((a: any) => a.attributeId);
      const existingAttributes = await this.prisma.productAttribute.findMany({
        where: { id: { in: attributeIds } },
      });
      if (existingAttributes.length !== attributeIds.length) {
        throw new BadRequestException('One or more attribute IDs are invalid');
      }
    }

    // Transaction: Create product with related data
    return this.prisma.$transaction(async (tx: any) => {
      const product = await tx.product.create({
        data: {
          sku,
          slug,
          categoryId,
          brandId,
          status: status || 'ACTIVE',
          isFeatured: isFeatured ?? false,
          hasVariants: hasVariants || false,
          thumbnailUrl,
          weight,
          length,
          width,
          height,
        },
      });

      // Create translations
      await tx.productTranslation.createMany({
        data: translations.map((t: any) => ({
          productId: product.id,
          locale: t.locale,
          name: t.name,
          description: t.description,
          shortDescription: t.shortDescription,
          metaTitle: t.metaTitle,
          metaDescription: t.metaDescription,
        })),
      });

      // Create variants
      if (variants && variants.length > 0) {
        await tx.productVariant.createMany({
          data: variants.map((v: any, index: number) => ({
            productId: product.id,
            sku: v.sku,
            name: v.name,
            nameRu: v.nameRu,
            nameKy: v.nameKy,
            price: v.price,
            sortOrder: v.sortOrder ?? index,
            imageUrl: v.imageUrl,
            isActive: v.isActive ?? true,
          })),
        });
      }

      // Create images
      if (images && images.length > 0) {
        await tx.productImage.createMany({
          data: images.map((img: any, index: number) => ({
            productId: product.id,
            url: img.url,
            altText: img.altText,
            sortOrder: img.sortOrder ?? index,
          })),
        });
      }

      // Create attributes
      if (attributes && attributes.length > 0) {
        await tx.productAttributeValue.createMany({
          data: attributes.map((attr: any) => ({
            productId: product.id,
            attributeId: attr.attributeId,
            value: attr.value,
          })),
        });
      }

      return tx.product.findUnique({
        where: { id: product.id },
        include: {
          translations: true,
          variants: true,
          images: { orderBy: { sortOrder: 'asc' } },
          attributes: { include: { attribute: true } },
          category: { include: { translations: true } },
          brand: true,
        },
      });
    });
  }

  async findAll(
    page = 1,
    limit = 20,
    locale?: string,
    categoryId?: string,
    brandId?: string,
    status?: string,
    search?: string,
    includeInactive = false,
  ) {
    const skip = (page - 1) * limit;
    const where: any = includeInactive
      ? {}
      : { status: 'ACTIVE', category: { isActive: true } };

    if (categoryId) where.categoryId = categoryId;
    if (brandId) where.brandId = brandId;
    if (status) where.status = status;
    if (search) {
      // Normalize search query: trim spaces, remove extra whitespace, convert to lowercase for stemming
      const normalizedSearch = search.trim().replace(/\s+/g, ' ');
      
      // Split into words for multi-word search
      const words = normalizedSearch.split(' ');
      
      // Create stemmed versions for Russian/Kyrgyz morphology (remove common endings)
      // Convert to lowercase first for consistent stemming
      const stemWords = words.map(word => {
        const lowerWord = word.toLowerCase();
        return lowerWord
          .replace(/[иы]$/, '') // тетради -> тетрад, ручки -> ручк
          .replace(/ей$/, '')   // тетрадей -> тетрад
          .replace(/ами$/, '')  // тетрадями -> тетрад
          .replace(/ах$/, '')   // тетрадях -> тетрад
          .replace(/ом$/, '')   // блокнотом -> блокнот
          .replace(/ую$/, '')   // школьную -> школьн
          .replace(/ая$/, '')   // школьная -> школьн
          .replace(/ой$/, '')   // школьной -> школьн
          .replace(/ые$/, '');  // школьные -> школьн
      });

      const searchConditions = [];

      // Search in SKU and slug
      searchConditions.push(
        { sku: { contains: normalizedSearch, mode: 'insensitive' } },
        { slug: { contains: normalizedSearch, mode: 'insensitive' } },
      );

      // For each word, search in name, description, and category name
      words.forEach((word, index) => {
        const stemmed = stemWords[index];
        searchConditions.push(
          // Product name
          { translations: { some: { name: { contains: word, mode: 'insensitive' } } } },
          { translations: { some: { name: { contains: stemmed, mode: 'insensitive' } } } },
          // Product description
          { translations: { some: { description: { contains: word, mode: 'insensitive' } } } },
          { translations: { some: { shortDescription: { contains: word, mode: 'insensitive' } } } },
          // Category name
          { category: { translations: { some: { name: { contains: word, mode: 'insensitive' } } } } },
          { category: { translations: { some: { name: { contains: stemmed, mode: 'insensitive' } } } } },
        );
      });

      where.OR = searchConditions;
    }

    const [products, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        include: includeInactive ? {
          translations: locale ? { where: { locale } } : true,
          variants: true,
          images: { orderBy: { sortOrder: 'asc' } },
          category: { include: { translations: locale ? { where: { locale } } : true } },
          brand: true,
          attributes: { include: { attribute: true } },
          prices: {
            where: includeInactive ? {} : {
              AND: [
                { OR: [{ isActive: true, isEstimate: false }, { isEstimate: true }] },
                { effectiveFrom: { lte: new Date() } },
                { OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: new Date() } }] },
              ],
            },
          },
          _count: { select: { reviews: true } },
        } : productCardInclude(locale),
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      data: products,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string, locale?: string) {
    const product = await this.prisma.product.findUnique({
      where: { id, status: 'ACTIVE', category: { isActive: true } },
      include: {
        translations: locale ? { where: { locale } } : true,
        variants: { orderBy: { sortOrder: 'asc' } },
        images: { orderBy: { sortOrder: 'asc' } },
        prices: { where: { OR: [{ isActive: true, isEstimate: false }, { isEstimate: true }] } },
        attributes: { include: { attribute: true } },
        category: { include: { translations: locale ? { where: { locale } } : true } },
        brand: true,
        reviews: {
          take: 5,
          orderBy: { createdAt: 'desc' },
          include: { user: { select: { id: true, email: true, profile: { select: { firstName: true, lastName: true } } } } },
        },
        _count: { select: { reviews: true } },
      },
    });

    if (!product) {
      throw new NotFoundException(`Product with ID "${id}" not found`);
    }

    return product;
  }

  async findBySlug(slug: string, locale?: string) {
    const product = await this.prisma.product.findUnique({
      where: { slug, status: 'ACTIVE', category: { isActive: true } },
      include: {
        translations: locale ? { where: { locale } } : true,
        variants: { orderBy: { sortOrder: 'asc' } },
        images: { orderBy: { sortOrder: 'asc' } },
        prices: { where: { OR: [{ isActive: true, isEstimate: false }, { isEstimate: true }] } },
        attributes: { include: { attribute: true } },
        category: { include: { translations: locale ? { where: { locale } } : true } },
        brand: true,
        reviews: {
          take: 5,
          orderBy: { createdAt: 'desc' },
          include: { user: { select: { id: true, email: true, profile: { select: { firstName: true, lastName: true } } } } },
        },
        _count: { select: { reviews: true } },
      },
    });

    if (!product) {
      throw new NotFoundException(`Product with slug "${slug}" not found`);
    }

    return product;
  }

  async update(id: string, updateProductDto: UpdateProductDto) {
    const {
      sku,
      slug,
      categoryId,
      brandId,
      status,
      isFeatured,
      hasVariants,
      thumbnailUrl,
      weight,
      length,
      width,
      height,
      translations,
      variants,
      images,
      attributes,
    } = updateProductDto;

    // Check product exists
    const existingProduct = await this.prisma.product.findUnique({
      where: { id },
      include: { images: { select: { url: true } }, variants: { select: { imageUrl: true } } },
    });
    if (!existingProduct) {
      throw new NotFoundException(`Product with ID "${id}" not found`);
    }

    const currentPhotoUrls = getUniquePhotoUrls(
      existingProduct.thumbnailUrl,
      existingProduct.images,
      existingProduct.variants,
    );
    const requestedPhotoUrls = getUniquePhotoUrls(
      thumbnailUrl === undefined ? existingProduct.thumbnailUrl : thumbnailUrl,
      images ?? existingProduct.images,
      variants ?? existingProduct.variants,
    );
    const preservesLegacyPhotoSet = currentPhotoUrls.size > MAX_PRODUCT_PHOTOS &&
      currentPhotoUrls.size === requestedPhotoUrls.size &&
      [...currentPhotoUrls].every((url) => requestedPhotoUrls.has(url));
    if (requestedPhotoUrls.size > MAX_PRODUCT_PHOTOS && !preservesLegacyPhotoSet) {
      throw new BadRequestException(`A product can have at most ${MAX_PRODUCT_PHOTOS} photos, including its main and variant photos`);
    }

    // Validate SKU uniqueness if changed
    if (sku && sku !== existingProduct.sku) {
      const skuConflict = await this.prisma.product.findUnique({ where: { sku } });
      if (skuConflict) {
        throw new ConflictException(`Product with SKU "${sku}" already exists`);
      }
    }

    // Validate slug uniqueness if changed
    if (slug && slug !== existingProduct.slug) {
      const slugConflict = await this.prisma.product.findUnique({ where: { slug } });
      if (slugConflict) {
        throw new ConflictException(`Product with slug "${slug}" already exists`);
      }
    }

    // Validate category if changed
    if (categoryId) {
      const category = await this.prisma.category.findUnique({ where: { id: categoryId } });
      if (!category) {
        throw new NotFoundException(`Category with ID "${categoryId}" not found`);
      }
    }

    // Validate brand if changed
    if (brandId) {
      const brand = await this.prisma.brand.findUnique({ where: { id: brandId } });
      if (!brand) {
        throw new NotFoundException(`Brand with ID "${brandId}" not found`);
      }
    }

    // Transaction: Update product with related data
    return this.prisma.$transaction(async (tx: any) => {
      await tx.product.update({
        where: { id },
        data: {
          ...(sku && { sku }),
          ...(slug && { slug }),
          ...(categoryId && { categoryId }),
          ...(brandId !== undefined && { brandId }),
          ...(status && { status }),
          ...(isFeatured !== undefined && { isFeatured }),
          ...(hasVariants !== undefined && { hasVariants }),
          ...(thumbnailUrl !== undefined && { thumbnailUrl }),
          ...(weight !== undefined && { weight }),
          ...(length !== undefined && { length }),
          ...(width !== undefined && { width }),
          ...(height !== undefined && { height }),
        },
      });

      // Update translations
      if (translations && translations.length > 0) {
        await tx.productTranslation.deleteMany({ where: { productId: id } });
        await tx.productTranslation.createMany({
          data: translations.map((t: any) => ({
            productId: id,
            locale: t.locale,
            name: t.name,
            description: t.description,
            shortDescription: t.shortDescription,
            metaTitle: t.metaTitle,
            metaDescription: t.metaDescription,
          })),
        });
      }

      // Update variants
      if (variants) {
        const currentVariants = await tx.productVariant.findMany({
          where: { productId: id },
          select: { id: true },
        });
        const currentVariantIds = new Set(currentVariants.map((variant: { id: string }) => variant.id));
        const submittedVariantIds = new Set<string>();

        for (const [index, variant] of variants.entries()) {
          const data = {
            sku: variant.sku,
            name: variant.name,
            nameRu: variant.nameRu,
            nameKy: variant.nameKy,
            price: variant.price,
            sortOrder: variant.sortOrder ?? index,
            imageUrl: variant.imageUrl,
            isActive: variant.isActive ?? true,
          };

          if (variant.id) {
            if (!currentVariantIds.has(variant.id) || submittedVariantIds.has(variant.id)) {
              throw new BadRequestException('Invalid or duplicate product variant');
            }
            submittedVariantIds.add(variant.id);
            await tx.productVariant.update({ where: { id: variant.id }, data });
          } else {
            await tx.productVariant.create({ data: { ...data, productId: id } });
          }
        }

        for (const currentVariant of currentVariants) {
          if (submittedVariantIds.has(currentVariant.id)) continue;
          const isReferencedByCart = await tx.cartItem.count({ where: { variantId: currentVariant.id } });
          if (isReferencedByCart > 0) {
            await tx.productVariant.update({ where: { id: currentVariant.id }, data: { isActive: false } });
          } else {
            await tx.productVariant.delete({ where: { id: currentVariant.id } });
          }
        }
      }

      // Update images
      if (images) {
        await tx.productImage.deleteMany({ where: { productId: id } });
        if (images.length > 0) {
          await tx.productImage.createMany({
            data: images.map((img: any, index: number) => ({
              productId: id,
              url: img.url,
              altText: img.altText,
              sortOrder: img.sortOrder ?? index,
            })),
          });
        }
      }

      // Update attributes
      if (attributes) {
        await tx.productAttributeValue.deleteMany({ where: { productId: id } });
        if (attributes.length > 0) {
          await tx.productAttributeValue.createMany({
            data: attributes.map((attr: any) => ({
              productId: id,
              attributeId: attr.attributeId,
              value: attr.value,
            })),
          });
        }
      }

      return tx.product.findUnique({
        where: { id },
        include: {
          translations: true,
          variants: true,
          images: { orderBy: { sortOrder: 'asc' } },
          attributes: { include: { attribute: true } },
          category: { include: { translations: true } },
          brand: true,
        },
      });
    });
  }

  async remove(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: { orderItems: true, cartItems: true },
    });

    if (!product) {
      throw new NotFoundException(`Product with ID "${id}" not found`);
    }

    if (product.orderItems.length > 0) {
      throw new BadRequestException(
        `Cannot delete product because it has ${product.orderItems.length} order items`,
      );
    }

    if (product.cartItems.length > 0) {
      throw new BadRequestException(
        `Cannot delete product because it is in ${product.cartItems.length} carts`,
      );
    }

    return this.prisma.product.delete({ where: { id } });
  }

  async getBySku(sku: string) {
    const product = await this.prisma.product.findUnique({
      where: { sku, status: 'ACTIVE', category: { isActive: true } },
      include: {
        translations: true,
        variants: true,
        images: { orderBy: { sortOrder: 'asc' } },
        attributes: { include: { attribute: true } },
        category: { include: { translations: true } },
        brand: true,
      },
    });

    if (!product) {
      throw new NotFoundException(`Product with SKU "${sku}" not found`);
    }

    return product;
  }
}
