import { UserModel } from '../models/user.model.js';
import { MembershipModel } from '../models/membership.model.js';
import { RoleModel } from '../models/role.model.js';

export const authRepository = {
  async findUserByEmail(email: string) {
    return UserModel.findOne({ email: email.toLowerCase(), isActive: true });
  },

  async findUserById(userId: string) {
    return UserModel.findById(userId);
  },

  async updateRefreshTokenHash(userId: string, hash: string | null) {
    return UserModel.findByIdAndUpdate(userId, { refreshTokenHash: hash });
  },

  async findMembershipsByUser(userId: string) {
    return MembershipModel.find({ userId })
      .populate('branchId', 'name code currency')
      .populate('roleId', 'name permissions')
      .lean();
  },

  async findMembership(userId: string, branchId: string) {
    return MembershipModel.findOne({ userId, branchId })
      .populate<{ roleId: { _id: string; name: string; permissions: string[] } }>('roleId', 'name permissions')
      .lean();
  },

  async findRolePermissions(roleId: string) {
    const role = await RoleModel.findById(roleId).select('permissions').lean();
    return role?.permissions ?? [];
  },
};
