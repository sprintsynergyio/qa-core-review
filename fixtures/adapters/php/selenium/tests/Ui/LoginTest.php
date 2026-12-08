<?php

namespace SauceDemo\Tests\Ui;

use Facebook\WebDriver\Chrome\ChromeDriver;
use Facebook\WebDriver\Remote\DesiredCapabilities;
use Facebook\WebDriver\Remote\RemoteWebDriver;
use Facebook\WebDriver\WebDriverBy;
use Facebook\WebDriver\WebDriverExpectedCondition;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Panther\Client;
use Symfony\Component\Panther\PantherTestCase;

class LoginTest extends TestCase
{
    private RemoteWebDriver $driver;

    protected function setUp(): void
    {
        $this->driver = RemoteWebDriver::create('http://localhost:4444/wd/hub', DesiredCapabilities::chrome());
        $this->driver->manage()->timeouts()->implicitlyWait(10);
    }

    protected function tearDown(): void
    {
        $this->driver->quit();
    }

    public function testSelectors(): void
    {
        $this->driver->get('https://www.saucedemo.com');
        $this->driver->navigate()->refresh();
        $this->driver->findElement(WebDriverBy::id('user-name'))->sendKeys('standard_user');
        $this->driver->findElement(WebDriverBy::name('password'))->sendKeys('secret_sauce');
        $this->driver->findElement(WebDriverBy::cssSelector('[data-test="login-button"]'))->click();
        $this->driver->wait(10)->until(WebDriverExpectedCondition::urlContains('inventory'));
        $this->driver->findElement(WebDriverBy::xpath('/html/body/div[1]/div/div[2]/button[3]'))->click();
        $this->driver->findElement(WebDriverBy::className('css-1q2w3e4'))->click();
        $this->driver->findElement(WebDriverBy::linkText('About'))->click();
        $this->driver->findElement(WebDriverBy::partialLinkText('Abo'))->click();
        $this->driver->findElement(WebDriverBy::tagName('footer'))->click();
        $items = $this->driver->findElements(WebDriverBy::cssSelector('.inventory_item'));
        $items[2]->click();
        $this->driver->findElements(WebDriverBy::className('inventory_item_name'))[1]->click();
        $this->assertNotNull($this->driver->findElement(WebDriverBy::id('checkout')));
        $this->assertTrue($items[0]->isDisplayed());
        $this->assertCount(6, $items);
        $this->driver->close();
    }

    public function testOwnDrivers(): void
    {
        $chrome = ChromeDriver::start();
        $firefox = Client::createFirefoxClient();
        $panther = Client::createChromeClient();
        $chrome->get('https://www.saucedemo.com');
        $panther->quit();
        $this->assertStringContainsString('Swag', $firefox->getTitle());
    }
}

class SearchTest extends PantherTestCase
{
    public function testCrawler(): void
    {
        $client = static::createPantherClient();
        $browser = self::createHttpBrowserClient();
        $crawler = $client->request('GET', 'https://www.saucedemo.com');
        $client->submitForm('Login', ['user-name' => 'standard_user']);
        $client->clickLink('About');
        $client->waitFor('.inventory_list');
        $client->waitForVisibility('#about');
        $crawler->filter('.inventory_item')->eq(2)->click();
        $crawler->filter('.inventory_item')->first()->click();
        $crawler->filter('.inventory_item')->last()->click();
        $crawler->filterXPath('//div[@id="inventory_container"]/div/div[3]')->click();
        $this->assertCount(6, $crawler->filter('.inventory_item'));
        $this->assertSelectorTextContains('.title', 'Products');
        $browser->request('GET', '/');
        $this->assertResponseIsSuccessful();
        $this->assertResponseStatusCodeSame(200);
    }
}
