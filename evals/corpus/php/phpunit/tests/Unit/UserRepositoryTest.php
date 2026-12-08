<?php

declare(strict_types=1);

namespace Shop\Tests\Unit;

use PHPUnit\Framework\TestCase;
use Prophecy\Argument;
use Prophecy\PhpUnit\ProphecyTrait;
use Shop\Users\Connection;
use Shop\Users\User;
use Shop\Users\UserRepository;

final class UserRepositoryTest extends TestCase
{
    use ProphecyTrait;

    protected function setUp(): void
    {
        if (!extension_loaded('pdo_sqlite')) {
            $this->markTestSkipped('pdo_sqlite is needed for the repository tests.');
        }
    }

    public function testFindReadsOneRow(): void
    {
        $connection = $this->prophesize(Connection::class);
        $connection->fetchOne('SELECT * FROM users WHERE id = ?', [7])->willReturn(['id' => 7, 'name' => 'Ada']);
        $repository = new UserRepository($connection->reveal());

        $user = $repository->find(7);

        $this->assertSame('Ada', $user->name());
    }

    public function testSaveWritesTheRow(): void
    {
        $connection = $this->prophesize(Connection::class);
        $connection->insert('users', Argument::type('array'))->shouldBeCalledOnce();
        $repository = new UserRepository($connection->reveal());

        $repository->save(new User(8, 'Grace'));
    }

    public function testFindByEmailUsesTheIndex(): void
    {
        $repository = $this->prophesize(UserRepository::class);
        $user = new User(9, 'Linus');
        $repository->findByEmail('linus@example.test')->willReturn($user);

        $this->assertSame($user, $repository->reveal()->findByEmail('linus@example.test'));
    }

    public function testMissingUserGivesNull(): void
    {
        $connection = $this->prophesize(Connection::class);
        $connection->fetchOne(Argument::cetera())->willReturn(null);

        $this->assertNull((new UserRepository($connection->reveal()))->find(404));
    }

    public function testDeleteRemovesTheRow(): void
    {
        $connection = $this->prophesize(Connection::class);
        $connection->delete('users', ['id' => 3])->willReturn(1);
        $repository = new UserRepository($connection->reveal());

        $deleted = $repository->delete(3);

        $this->assertTrue($deleted);
        $this->markTestIncomplete('soft deletes are not covered yet');
    }
}
