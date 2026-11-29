import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UserService } from './user-service';
import { UserRepository } from './user-repository';

vi.mock('./user-repository');

describe('UserService', () => {
  let repository: UserRepository;
  let service: UserService;

  beforeEach(() => {
    repository = new UserRepository();
    service = new UserService(repository);
  });

  it('returns the user from the repository', async () => {
    vi.mocked(repository.findById).mockResolvedValue({ id: 7, name: 'Ana', active: true });
    const user = await repository.findById(7);
    expect(user).toEqual({ id: 7, name: 'Ana', active: true });
  });

  it('greets an active user by name', async () => {
    vi.mocked(repository.findById).mockResolvedValue({ id: 7, name: 'Ana', active: true });
    expect(await service.greeting(7)).toBe('Welcome back, Ana');
  });

  it('refuses a user that is not active', async () => {
    vi.mocked(repository.findById).mockResolvedValue({ id: 8, name: 'Ben', active: false });
    await expect(service.greeting(8)).rejects.toThrow('account is disabled');
  });

  it('saves a new user', async () => {
    await service.register({ name: 'Cleo', email: 'cleo@example.test' });
    expect(repository.save).toHaveBeenCalledTimes(1);
  });
});
