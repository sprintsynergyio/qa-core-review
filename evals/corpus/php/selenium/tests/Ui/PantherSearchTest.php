<?php

declare(strict_types=1);

namespace SauceDemo\Tests\Ui;

use Symfony\Component\Panther\PantherTestCase;

final class PantherSearchTest extends PantherTestCase
{
    public function testInventoryListsSixProducts(): void
    {
        $client = static::createPantherClient(['external_base_uri' => 'https://www.saucedemo.com']);
        $client->request('GET', '/');
        $client->submitForm('Login', ['user-name' => 'standard_user', 'password' => 'secret_sauce']);

        $client->waitFor('.inventory_list');

        $this->assertSelectorTextContains('.title', 'Products');
        $this->assertCount(6, $client->getCrawler()->filter('.inventory_item'));
    }

    public function testSortingByPriceShowsTheCheapestFirst(): void
    {
        $client = static::createPantherClient(['external_base_uri' => 'https://www.saucedemo.com']);
        $client->request('GET', '/');
        $client->submitForm('Login', ['user-name' => 'standard_user', 'password' => 'secret_sauce']);
        $client->waitFor('.inventory_list');

        $crawler = $client->getCrawler();
        $crawler->filter('[data-test="product-sort-container"]')->selectOption('lohi');

        $first = $crawler->filterXPath('//div[@id="inventory_container"]/div/div[1]/div[2]/div[2]/div')->text();
        $this->assertSame('$7.99', $first);
    }

    public function testProductPageOpensFromTheList(): void
    {
        $client = static::createPantherClient(['external_base_uri' => 'https://www.saucedemo.com']);
        $client->request('GET', '/');
        $client->submitForm('Login', ['user-name' => 'standard_user', 'password' => 'secret_sauce']);
        $client->waitFor('.inventory_list');

        $client->clickLink('Sauce Labs Backpack');
        $client->waitFor('.inventory_details_name');
    }

    public function testFooterShowsTheCopyright(): void
    {
        $client = static::createPantherClient(['external_base_uri' => 'https://www.saucedemo.com']);
        $client->request('GET', '/');
        $client->submitForm('Login', ['user-name' => 'standard_user', 'password' => 'secret_sauce']);
        $client->waitFor('.footer');

        $this->assertSelectorTextContains('.footer_copy', 'Sauce Labs');
    }

    public function testBurgerMenuLinksToAbout(): void
    {
        $client = static::createPantherClient(['external_base_uri' => 'https://www.saucedemo.com']);
        $client->request('GET', '/');
        $client->submitForm('Login', ['user-name' => 'standard_user', 'password' => 'secret_sauce']);
        $client->waitFor('.inventory_list');

        $client->getCrawler()->filter('#react-burger-menu-btn')->click();
        $client->waitForVisibility('#about_sidebar_link');

        $this->assertSelectorAttributeContains('#about_sidebar_link', 'href', 'saucelabs.com');
    }
}
