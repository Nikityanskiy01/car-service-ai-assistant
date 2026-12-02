import { describe, expect, it } from 'vitest';
import { authUserSchema, loginResponseSchema } from './schemas';

describe('api schemas', () => {
  it('принимает пользователя кабинета', () => {
    const parsed = authUserSchema.parse({
      id: 'u1',
      email: 'client@example.local',
      fullName: 'Иван',
      phone: '+79990000000',
      role: 'CLIENT',
    });
    expect(parsed.id).toBe('u1');
  });

  it('отклоняет ответ без id', () => {
    const parsed = authUserSchema.safeParse({
      email: 'x@t.test',
      fullName: 'X',
      phone: '+7',
      role: 'CLIENT',
    });
    expect(parsed.success).toBe(false);
  });

  it('различает 2FA challenge и успешный вход', () => {
    expect(
      loginResponseSchema.parse({
        requires2fa: true,
        challengeToken: 'tok',
      }).requires2fa,
    ).toBe(true);
    const ok = loginResponseSchema.parse({
      user: {
        id: 'u1',
        email: 'a@t.test',
        fullName: 'A',
        phone: '+7',
        role: 'MANAGER',
      },
    });
    expect('user' in ok && ok.user.id).toBe('u1');
  });
});
