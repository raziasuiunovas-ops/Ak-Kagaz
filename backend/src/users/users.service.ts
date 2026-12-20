import {
  Injectable,
  NotFoundException,
  ConflictException,
  Logger,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../common/services/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { CreateAddressDto } from './dto/create-address.dto';
import { UpdateAddressDto } from './dto/update-address.dto';
import { Prisma, UserStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { addressGroups, sameAddress } from './address-identity';

const customerSalesWhere: Prisma.OrderWhereInput = {
  currency: 'KGS',
  status: { notIn: ['CANCELLED', 'REFUNDED'] },
  payments: { none: { status: 'REFUNDED' } },
  OR: [
    { status: 'DELIVERED' },
    { payments: { some: { status: 'COMPLETED' } } },
  ],
};

type CustomerTier = 'REGULAR' | 'SILVER' | 'GOLD' | 'VIP';

function getCustomerTier(totalSpent: number): CustomerTier {
  if (totalSpent > 10_000) return 'VIP';
  if (totalSpent >= 6_000) return 'GOLD';
  if (totalSpent >= 5_000) return 'SILVER';
  return 'REGULAR';
}

function bishkekDateKey(date: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bishkek', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((entry) => entry.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function parseBishkekDate(value: string, label: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new BadRequestException(`${label} must use YYYY-MM-DD format`);
  }
  const utcDate = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(utcDate.getTime()) || utcDate.toISOString().slice(0, 10) !== value) {
    throw new BadRequestException(`${label} is not a valid date`);
  }
  return new Date(`${value}T00:00:00.000+06:00`);
}

@Injectable()
export class UsersService {
  private readonly employeeRoleNames = ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'WAREHOUSE', 'ACCOUNTANT'];

  private readonly logger = new Logger(UsersService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateUserDto) {
    // Check if user already exists
    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [{ email: dto.email }, ...(dto.phone ? [{ phone: dto.phone }] : [])],
      },
    });

    if (existing) {
      throw new ConflictException('User with this email or phone already exists');
    }

    // Hash password if provided
    const passwordHash = dto.password ? await bcrypt.hash(dto.password, 10) : undefined;

    // Create user with profile in transaction
    const user = await this.prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          email: dto.email,
          phone: dto.phone,
          passwordHash,
          status: dto.status || UserStatus.ACTIVE,
          locale: dto.locale || 'ru',
          profile: {
            create: {
              firstName: dto.firstName,
              lastName: dto.lastName,
              middleName: dto.middleName,
              birthDate: dto.birthDate,
              gender: dto.gender,
            },
          },
        },
        include: {
          profile: true,
        },
      });

      // Assign default CUSTOMER role if not specified
      if (!dto.roleIds || dto.roleIds.length === 0) {
        const customerRole = await tx.role.findUnique({
          where: { name: 'CUSTOMER' },
        });

        if (customerRole) {
          await tx.userRole.create({
            data: {
              userId: newUser.id,
              roleId: customerRole.id,
            },
          });
        }
      } else {
        // Assign specified roles
        for (const roleId of dto.roleIds) {
          await tx.userRole.create({
            data: {
              userId: newUser.id,
              roleId,
            },
          });
        }
      }

      return newUser;
    });

    this.logger.log(`User created: ${user.email}`);

    return this.sanitizeUser(user);
  }

  async createAsAdmin(dto: CreateUserDto, actorRoles: string[]) {
    if (!actorRoles.includes('SUPER_ADMIN') && dto.roleIds?.length) {
      const assignedRoles = await this.prisma.role.findMany({
        where: { id: { in: [...new Set(dto.roleIds)] } },
        select: { name: true },
      });
      if (assignedRoles.some((role) => role.name === 'SUPER_ADMIN')) {
        throw new ForbiddenException('Создавать аккаунт суперадминистратора может только суперадминистратор.');
      }
    }
    return this.create(dto);
  }

  async getFavoriteProductIds(userId: string): Promise<string[]> {
    const list = await this.prisma.userFavoriteList.findFirst({
      where: { userId, isDefault: true },
      orderBy: { createdAt: 'asc' },
      select: { productIds: true },
    });
    return list?.productIds ?? [];
  }

  async setFavoriteProductIds(userId: string, productIds: string[]): Promise<string[]> {
    if (!Array.isArray(productIds) || productIds.length > 100 || productIds.some((id) => typeof id !== 'string' || id.length > 100)) {
      throw new BadRequestException('Favorite product IDs must be a list of at most 100 valid IDs');
    }
    const uniqueIds = [...new Set(productIds)];
    if (uniqueIds.length !== productIds.length) {
      throw new BadRequestException('Favorite product IDs must be unique');
    }

    const activeProducts = uniqueIds.length
      ? await this.prisma.product.findMany({
          where: { id: { in: uniqueIds }, status: 'ACTIVE' },
          select: { id: true },
        })
      : [];
    if (activeProducts.length !== uniqueIds.length) {
      throw new BadRequestException('Favorites can only contain published products');
    }

    return this.prisma.$transaction(async (tx) => {
      const current = await tx.userFavoriteList.findFirst({
        where: { userId, isDefault: true },
        orderBy: { createdAt: 'asc' },
      });

      if (current) {
        const updated = await tx.userFavoriteList.update({
          where: { id: current.id },
          data: { productIds: uniqueIds },
          select: { productIds: true },
        });
        return updated.productIds;
      }

      const created = await tx.userFavoriteList.create({
        data: { userId, name: 'Избранное', isDefault: true, productIds: uniqueIds },
        select: { productIds: true },
      });
      return created.productIds;
    });
  }

  async findAll(params: {
    skip?: number;
    take?: number;
    search?: string;
    status?: UserStatus;
  }) {
    const { skip = 0, take = 20, search, status } = params;

    const where: any = {};

    if (search) {
      where.OR = [
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search } },
        { profile: { firstName: { contains: search, mode: 'insensitive' } } },
        { profile: { lastName: { contains: search, mode: 'insensitive' } } },
      ];
    }

    if (status) {
      where.status = status;
    }

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take,
        include: {
          profile: true,
          userRoles: {
            include: {
              role: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      data: users.map((user) => this.sanitizeUser(user)),
      pagination: {
        total,
        page: Math.floor(skip / take) + 1,
        pageSize: take,
        totalPages: Math.ceil(total / take),
      },
    };
  }

  async findEmployees(params: { skip?: number; take?: number; search?: string } = {}) {
    const { skip = 0, take = 100, search } = params;
    const normalizedSearch = search?.trim();
    const where: any = {
      userRoles: { some: { role: { name: { in: this.employeeRoleNames } } } },
      ...(normalizedSearch
        ? {
            OR: [
              { email: { contains: normalizedSearch, mode: 'insensitive' } },
              { phone: { contains: normalizedSearch } },
              { profile: { firstName: { contains: normalizedSearch, mode: 'insensitive' } } },
              { profile: { lastName: { contains: normalizedSearch, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [users, total, active, administrators] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          customerNumber: true,
          email: true,
          phone: true,
          status: true,
          locale: true,
          lastLoginAt: true,
          createdAt: true,
          profile: { select: { firstName: true, lastName: true, middleName: true } },
          userRoles: {
            where: { role: { name: { in: this.employeeRoleNames } } },
            select: { role: { select: { id: true, name: true, displayNameRu: true, displayNameKy: true } } },
          },
        },
      }),
      this.prisma.user.count({ where }),
      this.prisma.user.count({ where: { ...where, status: UserStatus.ACTIVE } }),
      this.prisma.user.count({
        where: { userRoles: { some: { role: { name: { in: ['SUPER_ADMIN', 'ADMIN'] } } } } },
      }),
    ]);

    return {
      data: users,
      summary: { total, active, administrators },
      meta: { total, page: Math.floor(skip / take) + 1, limit: take, totalPages: Math.ceil(total / take) },
    };
  }

  async createEmployee(dto: CreateUserDto, actorRoles: string[]) {
    if (!dto.password || dto.password.length < 8) {
      throw new BadRequestException('Для аккаунта сотрудника задайте пароль не короче 8 символов.');
    }
    const roleIds = [...new Set(dto.roleIds ?? [])];
    if (roleIds.length !== 1) {
      throw new BadRequestException('Выберите одну роль для нового сотрудника.');
    }

    const selectedRoles = await this.prisma.role.findMany({
      where: { id: { in: roleIds } },
      select: { id: true, name: true },
    });
    if (selectedRoles.length !== roleIds.length || selectedRoles.some((role) => !this.employeeRoleNames.includes(role.name))) {
      throw new BadRequestException('Для аккаунта сотрудника выберите существующую роль сотрудника.');
    }

    const canAssignAdministratorRole = actorRoles.includes('SUPER_ADMIN');
    const selectedRole = selectedRoles[0];
    if (!canAssignAdministratorRole && selectedRole.name === 'SUPER_ADMIN') {
      throw new ForbiddenException('Создавать аккаунт суперадминистратора может только суперадминистратор.');
    }

    return this.create({
      ...dto,
      email: dto.email.trim().toLowerCase(),
      roleIds,
      status: UserStatus.ACTIVE,
    });
  }

  async findCustomers(params: {
    skip?: number;
    take?: number;
    search?: string;
    status?: UserStatus;
    tier?: string;
  }) {
    const { skip = 0, take = 20, search, status, tier } = params;
    const normalizedSearch = search?.trim();
    const numberMatch = normalizedSearch?.match(/^(?:AK-)?(\d+)$/i);
    const searchedNumber = numberMatch ? Number(numberMatch[1]) : undefined;
    const where: any = {
      userRoles: { some: { role: { name: 'CUSTOMER' } } },
      ...(status ? { status } : {}),
      ...(normalizedSearch
        ? {
            OR: [
              { email: { contains: normalizedSearch, mode: 'insensitive' } },
              { phone: { contains: normalizedSearch } },
              { profile: { firstName: { contains: normalizedSearch, mode: 'insensitive' } } },
              { profile: { lastName: { contains: normalizedSearch, mode: 'insensitive' } } },
              ...(searchedNumber != null && searchedNumber <= 2_147_483_647 ? [{ customerNumber: searchedNumber }] : []),
            ],
          }
        : {}),
    };

    if (tier) {
      if (!['REGULAR', 'SILVER', 'GOLD', 'VIP'].includes(tier)) {
        throw new BadRequestException('Unsupported customer tier');
      }
      const spending = await this.prisma.order.groupBy({
        by: ['userId'],
        where: { ...customerSalesWhere, user: { userRoles: { some: { role: { name: 'CUSTOMER' } } } } },
        _sum: { total: true },
      });
      const matchingIds = spending
        .filter((row) => tier === 'REGULAR'
          ? getCustomerTier(Number(row._sum.total ?? 0)) !== 'REGULAR'
          : getCustomerTier(Number(row._sum.total ?? 0)) === tier)
        .map((row) => row.userId);
      where.id = tier === 'REGULAR' ? { notIn: matchingIds } : { in: matchingIds };
    }

    const [customers, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          customerNumber: true,
          email: true,
          phone: true,
          status: true,
          createdAt: true,
          lastLoginAt: true,
          profile: { select: { firstName: true, lastName: true, middleName: true } },
          _count: { select: { orders: true } },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    const customerIds = customers.map((customer) => customer.id);
    const spendingRows = customerIds.length
      ? await this.prisma.order.groupBy({
          by: ['userId'],
          where: {
            ...customerSalesWhere,
            userId: { in: customerIds },
          },
          _sum: { total: true },
          _count: { _all: true },
        })
      : [];
    const spendingByCustomer = new Map(spendingRows.map((row) => [row.userId, {
      totalSpent: Number(row._sum.total ?? 0),
      purchasedOrderCount: row._count._all,
    }]));

    return {
      data: customers.map(({ _count, ...customer }) => {
        const spending = spendingByCustomer.get(customer.id) ?? { totalSpent: 0, purchasedOrderCount: 0 };
        return {
          ...customer,
          orderCount: _count.orders,
          ...spending,
          crmStatus: getCustomerTier(spending.totalSpent),
        };
      }),
      pagination: {
        total,
        page: Math.floor(skip / take) + 1,
        pageSize: take,
        totalPages: Math.ceil(total / take),
      },
    };
  }

  async getCustomerSummary() {
    const customerRole = { userRoles: { some: { role: { name: 'CUSTOMER' } } } };
    const monthStart = parseBishkekDate(bishkekDateKey(new Date()).slice(0, 7) + '-01', 'monthStart');

    const [total, active, newThisMonth] = await Promise.all([
      this.prisma.user.count({ where: customerRole }),
      this.prisma.user.count({ where: { ...customerRole, status: UserStatus.ACTIVE } }),
      this.prisma.user.count({ where: { ...customerRole, createdAt: { gte: monthStart } } }),
    ]);

    return { total, active, newThisMonth };
  }

  async getCustomerLoyalty(userId: string) {
    const spending = await this.prisma.order.aggregate({
      where: { ...customerSalesWhere, userId },
      _sum: { total: true },
      _count: { _all: true },
    });
    const totalSpent = Number(spending._sum.total ?? 0);
    return {
      crmStatus: getCustomerTier(totalSpent),
      totalSpent,
      purchasedOrderCount: spending._count._all,
    };
  }

  async getCustomerRevenue(params: { period?: string; fromDate?: string; toDate?: string }) {
    const requestedPeriod = params.period ?? 'month';
    let fromDate = params.fromDate;
    let toDate = params.toDate;
    const period = requestedPeriod;
    const today = bishkekDateKey(new Date());

    if (requestedPeriod === 'month') {
      fromDate = `${today.slice(0, 7)}-01`;
      toDate = today;
    } else if (requestedPeriod === 'year') {
      fromDate = `${today.slice(0, 4)}-01-01`;
      toDate = today;
    } else if (requestedPeriod === 'all') {
      fromDate = undefined;
      toDate = undefined;
    } else if (requestedPeriod !== 'custom') {
      throw new BadRequestException('Unsupported customer revenue period');
    }

    if (period === 'custom' && (!fromDate || !toDate)) {
      throw new BadRequestException('Both dates are required for a custom period');
    }

    const start = fromDate ? parseBishkekDate(fromDate, 'fromDate') : undefined;
    const endStart = toDate ? parseBishkekDate(toDate, 'toDate') : undefined;
    if (start && endStart && start > endStart) {
      throw new BadRequestException('fromDate must be before or equal to toDate');
    }

    let endExclusive: Date | undefined;
    if (endStart) {
      endExclusive = new Date(endStart);
      endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
    }

    const orderWhere: Prisma.OrderWhereInput = {
      ...customerSalesWhere,
      ...(start || endExclusive
        ? { createdAt: { ...(start ? { gte: start } : {}), ...(endExclusive ? { lt: endExclusive } : {}) } }
        : {}),
    };
    const [orders, customers] = await Promise.all([
      this.prisma.order.aggregate({ where: orderWhere, _sum: { total: true }, _count: { _all: true } }),
      this.prisma.user.count({
        where: {
          userRoles: { some: { role: { name: 'CUSTOMER' } } },
          orders: { some: orderWhere },
        },
      }),
    ]);

    return {
      period,
      fromDate: fromDate ?? null,
      toDate: toDate ?? null,
      currency: 'KGS',
      revenue: Number(orders._sum.total ?? 0),
      orderCount: orders._count._all,
      customerCount: customers,
    };
  }

  async findCustomerDetails(id: string) {
    const customer = await this.prisma.user.findFirst({
      where: { id, userRoles: { some: { role: { name: 'CUSTOMER' } } } },
      select: {
        id: true,
        customerNumber: true,
        email: true,
        phone: true,
        status: true,
        createdAt: true,
        lastLoginAt: true,
        profile: { select: { firstName: true, lastName: true, middleName: true } },
      },
    });
    if (!customer) throw new NotFoundException('Customer not found');

    const [orders, reviews, spending] = await Promise.all([
      this.prisma.order.findMany({
        where: { userId: id },
        orderBy: { createdAt: 'desc' },
        include: {
          items: {
            include: {
              product: { select: { translations: { select: { locale: true, name: true } } } },
            },
          },
          deliveryAddress: { select: { addressLine1: true, city: true, region: true } },
          pickupLocation: { select: { name: true, address: true, city: true } },
          delivery: { select: { status: true, deliveredAt: true } },
          statusHistory: {
            where: { status: 'DELIVERED' },
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { createdAt: true },
          },
          payments: { select: { method: true, status: true, completedAt: true } },
        },
      }),
      this.prisma.review.findMany({
        where: { userId: id },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          rating: true,
          title: true,
          comment: true,
          status: true,
          createdAt: true,
          product: { select: { translations: { select: { locale: true, name: true } } } },
        },
      }),
      this.prisma.order.aggregate({
        where: { ...customerSalesWhere, userId: id },
        _sum: { total: true },
        _count: { _all: true },
      }),
    ]);
    const totalSpent = Number(spending._sum.total ?? 0);

    return {
      customer,
      crmStatus: getCustomerTier(totalSpent),
      totalSpent,
      purchasedOrderCount: spending._count._all,
      orders,
      reviews,
    };
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        profile: true,
        addresses: { where: { archivedAt: null } },
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    return this.sanitizeUser(user);
  }

  async findByEmail(email: string) {
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: {
        profile: true,
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException(`User with email ${email} not found`);
    }

    return this.sanitizeUser(user);
  }

  async update(id: string, dto: UpdateUserDto) {
    const user = await this.prisma.user.findUnique({ where: { id } });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    // Check email uniqueness if changing
    if (dto.email && dto.email !== user.email) {
      const existing = await this.prisma.user.findUnique({
        where: { email: dto.email },
      });

      if (existing) {
        throw new ConflictException('Email already in use');
      }
    }

    // Check phone uniqueness if changing
    if (dto.phone && dto.phone !== user.phone) {
      const existing = await this.prisma.user.findUnique({
        where: { phone: dto.phone },
      });

      if (existing) {
        throw new ConflictException('Phone already in use');
      }
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        email: dto.email,
        phone: dto.phone,
        status: dto.status,
        locale: dto.locale,
      },
      include: {
        profile: true,
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });

    this.logger.log(`User updated: ${updated.email}`);

    return this.sanitizeUser(updated);
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true },
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${userId} not found`);
    }

    if (user.profile) {
      await this.prisma.userProfile.update({
        where: { userId },
        data: {
          firstName: dto.firstName,
          lastName: dto.lastName,
          middleName: dto.middleName,
          birthDate: dto.birthDate,
          gender: dto.gender,
          avatarUrl: dto.avatarUrl,
        },
      });
    } else {
      await this.prisma.userProfile.create({
        data: {
          userId,
          firstName: dto.firstName,
          lastName: dto.lastName,
          middleName: dto.middleName,
          birthDate: dto.birthDate,
          gender: dto.gender,
          avatarUrl: dto.avatarUrl,
        },
      });
    }

    return this.findOne(userId);
  }

  async remove(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    // Soft delete: mark as INACTIVE instead of deleting
    await this.prisma.user.update({
      where: { id },
      data: { status: UserStatus.INACTIVE },
    });

    this.logger.log(`User deactivated: ${user.email}`);

    return { message: 'User deactivated successfully' };
  }

  async block(id: string, reason?: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    await this.prisma.user.update({
      where: { id },
      data: { status: UserStatus.BLOCKED },
    });

    this.logger.warn(`User blocked: ${user.email} - Reason: ${reason || 'Not specified'}`);

    return { message: 'User blocked successfully' };
  }

  async unblock(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    await this.prisma.user.update({
      where: { id },
      data: { status: UserStatus.ACTIVE },
    });

    this.logger.log(`User unblocked: ${user.email}`);

    return { message: 'User unblocked successfully' };
  }

  private async addressTransaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.prisma.$transaction(work, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2034' || attempt >= 2) throw error;
      }
    }
  }

  private activeAddresses(tx: Prisma.TransactionClient, userId: string) {
    return tx.userAddress.findMany({ where: { userId, archivedAt: null },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }, { id: 'asc' }] });
  }

  private cleanAddress(dto: CreateAddressDto) {
    const line = dto.addressLine1?.trim(), city = dto.city?.trim();
    if (!line || !city) throw new BadRequestException('Укажите город и адрес.');
    return { addressLine1: line, city, addressLine2: dto.addressLine2?.trim() || null,
      region: dto.region?.trim() || null, postalCode: dto.postalCode?.trim() || null,
      label: dto.label?.trim() || null, country: dto.country?.trim().toUpperCase() || 'KG',
      latitude: dto.latitude, longitude: dto.longitude };
  }

  async createAddress(userId: string, dto: CreateAddressDto) {
    const data = this.cleanAddress(dto);
    return this.addressTransaction(async (tx) => {
      if (!await tx.user.findUnique({ where: { id: userId }, select: { id: true } })) throw new NotFoundException('Пользователь не найден.');
      const addresses = await this.activeAddresses(tx, userId);
      const existing = addresses.find((address) => sameAddress(address, data));
      if (dto.isDefault) await tx.userAddress.updateMany({ where: { userId, archivedAt: null }, data: { isDefault: false } });
      if (existing) return dto.isDefault ? tx.userAddress.update({ where: { id: existing.id }, data: { isDefault: true } }) : existing;
      return tx.userAddress.create({ data: { ...data, userId, isDefault: dto.isDefault ?? false } });
    });
  }

  async updateAddress(userId: string, addressId: string, dto: UpdateAddressDto) {
    return this.addressTransaction(async (tx) => {
      const addresses = await this.activeAddresses(tx, userId);
      const group = addressGroups(addresses).find((items) => items.some((a) => a.id === addressId));
      if (!group) throw new NotFoundException('Адрес не найден.');
      const current = group[0];
      const data = this.cleanAddress({ ...current, ...dto, label: dto.label ?? current.label ?? '',
        addressLine2: dto.addressLine2 ?? current.addressLine2 ?? '', region: dto.region ?? current.region ?? '',
        postalCode: dto.postalCode ?? current.postalCode ?? '',
        latitude: dto.latitude ?? current.latitude ?? undefined, longitude: dto.longitude ?? current.longitude ?? undefined });
      const changed = (['addressLine1', 'addressLine2', 'city', 'region', 'postalCode', 'country'] as const)
        .some((key) => (data[key] ?? '') !== (current[key] ?? ''));
      const makeDefault = dto.isDefault ?? group.some((a) => a.isDefault);
      if (makeDefault) await tx.userAddress.updateMany({ where: { userId, archivedAt: null }, data: { isDefault: false } });
      let target = current;
      if (changed) {
        const other = addresses.find((a) => !group.some((g) => g.id === a.id) && sameAddress(a, data));
        target = other ?? await tx.userAddress.create({ data: { ...data, latitude: dto.latitude, longitude: dto.longitude, userId, isDefault: makeDefault } });
      }
      const archiveIds = group.filter((a) => changed || a.id !== current.id).map((a) => a.id);
      if (archiveIds.length) await tx.userAddress.updateMany({ where: { id: { in: archiveIds } }, data: { archivedAt: new Date(), isDefault: false } });
      return tx.userAddress.update({ where: { id: target.id }, data: { label: data.label,
        isDefault: makeDefault || (target.id !== current.id && target.isDefault) } });
    });
  }

  async removeAddress(userId: string, addressId: string) {
    return this.addressTransaction(async (tx) => {
      const group = addressGroups(await this.activeAddresses(tx, userId)).find((items) => items.some((a) => a.id === addressId));
      if (!group) throw new NotFoundException('Адрес не найден.');
      await tx.userAddress.updateMany({ where: { id: { in: group.map((a) => a.id) } }, data: { archivedAt: new Date(), isDefault: false } });
      return { message: 'Адрес удалён из адресной книги.' };
    });
  }

  async getAddresses(userId: string) {
    const addresses = await this.activeAddresses(this.prisma, userId);
    return addressGroups(addresses).map((group) => group[0]);
  }

  private sanitizeUser(user: any) {
    const { passwordHash, ...sanitized } = user;
    return sanitized;
  }
}
