import { BadRequestException } from '@nestjs/common';
import type { DocumentTabsService } from '../documents/document-tabs.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../auth/auth.types';
import { createAccessInquirySchema } from './access-inquiries.dto';
import { AccessInquiriesService } from './access-inquiries.service';

const base = { documentId: 1, permissionLevelId: 2, motive: 'Contrôle' };

describe('demandes d’accès : validation', () => {
  it('refuse une date inexistante et une période inversée', () => {
    expect(createAccessInquirySchema.safeParse({ ...base, startDate: '2026-02-31' }).success).toBe(false);
    expect(
      createAccessInquirySchema.safeParse({ ...base, startDate: '2026-05-02', endDate: '2026-05-01' }).success,
    ).toBe(false);
    expect(createAccessInquirySchema.safeParse({ ...base, startDate: '2026-05-01' }).success).toBe(true);
  });

  it('refuse une demande du niveau Denied', async () => {
    const create = jest.fn();
    const found = { findUnique: jest.fn().mockResolvedValue({}) };
    const prisma = {
      document: found,
      appUserGroup: found,
      permissionLevel: found,
      documentAccessInquiry: { create },
    };
    const service = new AccessInquiriesService(
      prisma as unknown as PrismaService,
      {} as DocumentTabsService,
    );
    await expect(
      service.create({ ...base, permissionLevelId: 1 }, { userGroupId: 5 } as AuthUser),
    ).rejects.toThrow(BadRequestException);
    expect(create).not.toHaveBeenCalled();
  });
});
