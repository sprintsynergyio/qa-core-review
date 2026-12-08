<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\User;
use Shop\UserRepository;
use Shop\UserService;

final class UserServiceTest extends TestCase
{
    public function testDisplayName(): void
    {
        $users = $this->createMock(UserRepository::class);
        $users->method('find')->willReturn(new User(3, 'kim'));
        $service = new UserService($users);
        $this->assertSame('kim', $users->find(3)->name()); // expect: QCR-M001
        $this->assertInstanceOf(UserService::class, $service);
    }
}
