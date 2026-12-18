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
import { UserStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';

@Injectable()
export class UsersService {
  private readonly employeeRoleNames = ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'WAREHOUSE'];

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
  }) {
    const { skip = 0, take = 20, search, status } = params;
    const normalizedSearch = search?.trim();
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
            ],
          }
        : {}),
    };

    const [customers, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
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

    return {
      data: customers.map(({ _count, ...customer }) => ({ ...customer, orderCount: _count.orders })),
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
    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);

    const [total, active, newThisMonth] = await Promise.all([
      this.prisma.user.count({ where: customerRole }),
      this.prisma.user.count({ where: { ...customerRole, status: UserStatus.ACTIVE } }),
      this.prisma.user.count({ where: { ...customerRole, createdAt: { gte: monthStart } } }),
    ]);

    return { total, active, newThisMonth };
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        profile: true,
        addresses: true,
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

  // Address management
  async createAddress(userId: string, dto: CreateAddressDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException(`User with ID ${userId} not found`);
    }

    // If this is default address, unset other defaults
    if (dto.isDefault) {
      await this.prisma.userAddress.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      });
    }

    const address = await this.prisma.userAddress.create({
      data: {
        userId,
        ...dto,
      },
    });

    return address;
  }

  async updateAddress(userId: string, addressId: string, dto: UpdateAddressDto) {
    const address = await this.prisma.userAddress.findFirst({
      where: { id: addressId, userId },
    });

    if (!address) {
      throw new NotFoundException('Address not found');
    }

    // If setting as default, unset other defaults
    if (dto.isDefault) {
      await this.prisma.userAddress.updateMany({
        where: { userId, isDefault: true, id: { not: addressId } },
        data: { isDefault: false },
      });
    }

    return this.prisma.userAddress.update({
      where: { id: addressId },
      data: dto,
    });
  }

  async removeAddress(userId: string, addressId: string) {
    const address = await this.prisma.userAddress.findFirst({
      where: { id: addressId, userId },
    });

    if (!address) {
      throw new NotFoundException('Address not found');
    }

    await this.prisma.userAddress.delete({
      where: { id: addressId },
    });

    return { message: 'Address deleted successfully' };
  }

  async getAddresses(userId: string) {
    return this.prisma.userAddress.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  }

  private sanitizeUser(user: any) {
    const { passwordHash, ...sanitized } = user;
    return sanitized;
  }
}
