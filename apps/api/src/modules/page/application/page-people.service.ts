import { Inject, Injectable } from '@nestjs/common';
import type { MemberDto, PersonDto } from '@nova/shared';
import { MemberService } from '../../workspace/application/member.service.js';
import type { AccessPath, Viewer } from '../domain/access.js';
import { PageAccessService } from './page-access.service.js';

const viewerOf = ({ email, role }: MemberDto): Viewer => ({
  email: email.toLowerCase(),
  isMember: role !== 'guest',
});

/** Sahifaga aloqador odamlar. Faqat havola orqali o'qiydiganlar bunga kirmaydi. */
@Injectable()
export class PagePeopleService {
  constructor(
    @Inject(PageAccessService) private readonly access: PageAccessService,
    @Inject(MemberService) private readonly members: MemberService,
  ) {}

  /** Tanlash ro'yxati. Mehmon faqat shu sahifani ochadiganlarni ko'radi: a'zolar ro'yxati unga yopiq. */
  async candidates(pageId: string, userId: string): Promise<PersonDto[]> {
    const { path, viewer } = await this.access.open(pageId, userId, 'content');
    const people = await this.assignable(pageId);
    return people
      .filter((person) => viewer?.isMember || canOpen(path, person))
      .map(({ id, name }) => ({ id, name }));
  }

  /** Biriktirish mumkin bo'lganlar: hamma a'zolar va shu sahifa ochilgan mehmonlar. */
  async assignableIds(pageId: string): Promise<Set<string>> {
    return new Set((await this.assignable(pageId)).map(({ id }) => id));
  }

  /** Berilganlardan sahifani hozir ocha oladiganlari. */
  async whoCanOpen(
    pageId: string,
    userIds: string[],
  ): Promise<{ workspaceId: string; userIds: string[] }> {
    const { page, path } = await this.access.locate(pageId);
    const { workspaceId } = page.snapshot;
    const allowed = (await this.members.participants(workspaceId)).filter(
      (person) => userIds.includes(person.id) && canOpen(path, person),
    );
    return { workspaceId, userIds: allowed.map(({ id }) => id) };
  }

  private async assignable(pageId: string): Promise<MemberDto[]> {
    const { page, path } = await this.access.locate(pageId);
    const people = await this.members.participants(page.snapshot.workspaceId);
    return people.filter((person) => person.role !== 'guest' || canOpen(path, person));
  }
}

const canOpen = (path: AccessPath, person: MemberDto) => path.resolve(viewerOf(person)) !== null;
