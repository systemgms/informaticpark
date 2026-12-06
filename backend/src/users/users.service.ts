import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { USER_SELECT } from '../common/utils/user.util';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async findById(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: USER_SELECT,
    });
    if (!user) {
      throw new NotFoundException(`Usuario con id ${id} no encontrado`);
    }
    return user;
  }

  async createUserAsAdmin(data: {
    name: string;
    email: string;
    password: string;
    role?: Role;
    isActive?: boolean;
    custodianId?: number;
  }) {
    // Validate custodian exists if provided
    if (data.custodianId) {
      const custodian = await this.prisma.custodian.findUnique({
        where: { id: data.custodianId, isDeleted: false },
      });
      if (!custodian) {
        throw new NotFoundException(
          `Custodio con id ${data.custodianId} no encontrado`,
        );
      }
      // Check if custodian is already linked to another user
      const existingUser = await this.prisma.user.findUnique({
        where: { custodianId: data.custodianId },
      });
      if (existingUser) {
        throw new ConflictException(
          'Este custodio ya está vinculado a otro usuario',
        );
      }
    }

    const hashedPassword = await bcrypt.hash(data.password, 12);

    try {
      return await this.prisma.user.create({
        data: {
          name: data.name,
          email: data.email,
          password: hashedPassword,
          role: data.role || Role.USER,
          isActive: data.isActive ?? true,
          ...(data.custodianId !== undefined
            ? { custodianId: data.custodianId }
            : {}),
        },
        select: USER_SELECT,
      });
    } catch (error) {
      this.rethrowDuplicateEmail(error);
      throw error;
    }
  }

  private rethrowDuplicateEmail(error: unknown): void {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002' &&
      // Prisma reports the violated field in meta.target, or inside
      // meta.driverAdapterError when the pg driver adapter is used.
      JSON.stringify(error.meta ?? {}).includes('email')
    ) {
      throw new ConflictException('Ya existe un usuario con ese correo');
    }
  }

  async updateUserAsAdmin(
    id: number,
    data: {
      name?: string;
      email?: string;
      password?: string;
      role?: Role;
      isActive?: boolean;
      custodianId?: number | null;
    },
  ) {
    // Validate custodian exists if provided
    if (data.custodianId) {
      const custodian = await this.prisma.custodian.findUnique({
        where: { id: data.custodianId, isDeleted: false },
      });
      if (!custodian) {
        throw new NotFoundException(
          `Custodio con id ${data.custodianId} no encontrado`,
        );
      }
      // Check if custodian is already linked to another user
      const existingUser = await this.prisma.user.findFirst({
        where: { custodianId: data.custodianId, id: { not: id } },
      });
      if (existingUser) {
        throw new ConflictException(
          'Este custodio ya está vinculado a otro usuario',
        );
      }
    }

    const isLeavingAdmin =
      (data.role !== undefined && data.role !== Role.ADMIN) ||
      data.isActive === false;
    if (isLeavingAdmin) {
      await this.assertAnotherActiveAdminExists(id);
    }

    const updateData: Prisma.UserUpdateInput = {};

    if (data.name !== undefined) updateData.name = data.name;
    if (data.email !== undefined) updateData.email = data.email;
    if (data.role !== undefined) updateData.role = data.role;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;
    if ('custodianId' in data) {
      updateData.custodian = data.custodianId
        ? { connect: { id: data.custodianId } }
        : { disconnect: true };
    }

    if (data.password !== undefined) {
      updateData.password = await bcrypt.hash(data.password, 12);
    }

    try {
      return await this.prisma.user.update({
        where: { id },
        data: updateData,
        select: USER_SELECT,
      });
    } catch (error) {
      this.rethrowDuplicateEmail(error);
      throw error;
    }
  }

  /**
   * Blocks removing the last active ADMIN (by deleting, deactivating or
   * demoting them), so the system never ends up without an administrator.
   * Does nothing when the target is not an active ADMIN.
   */
  private async assertAnotherActiveAdminExists(id: number): Promise<void> {
    const target = await this.prisma.user.findUnique({
      where: { id },
      select: { role: true, isActive: true },
    });
    if (!target || target.role !== Role.ADMIN || !target.isActive) return;

    const otherAdmins = await this.prisma.user.count({
      where: { role: Role.ADMIN, isActive: true, id: { not: id } },
    });
    if (otherAdmins === 0) {
      throw new BadRequestException(
        'No se puede eliminar, desactivar ni cambiar el rol del único administrador. Designa primero a otro administrador.',
      );
    }
  }

  async setActive(id: number, isActive: boolean) {
    if (!isActive) {
      await this.assertAnotherActiveAdminExists(id);
    }
    return this.prisma.user.update({
      where: { id },
      data: { isActive },
      select: USER_SELECT,
    });
  }

  softDelete(id: number) {
    return this.setActive(id, false);
  }

  private buildWhere(
    shouldIncludeInactive: boolean,
    search?: string,
  ): Prisma.UserWhereInput {
    return {
      ...(shouldIncludeInactive ? {} : { isActive: true }),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
  }

  findAll(
    page = 1,
    limit = 20,
    shouldIncludeInactive = false,
    search?: string,
  ) {
    const skip = (page - 1) * limit;
    return this.prisma.user.findMany({
      where: this.buildWhere(shouldIncludeInactive, search),
      select: USER_SELECT,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    });
  }

  count(shouldIncludeInactive = false, search?: string) {
    return this.prisma.user.count({
      where: this.buildWhere(shouldIncludeInactive, search),
    });
  }
}
