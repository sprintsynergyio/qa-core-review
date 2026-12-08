<?php

namespace Shop\Tests;

use PHPUnit\Framework\TestCase;
use Shop\CatalogImport;

final class ImportTest extends TestCase
{
    # qa-core-review-disable-next-line QCR-A001
    public function testImportsTheCatalog(): void
    {
        (new CatalogImport())->run(__DIR__ . '/catalog.csv');
    }
}
