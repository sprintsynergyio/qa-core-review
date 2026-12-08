Feature: Prices API

  Scenario: The backpack price
    When I ask the price of "SKU-1001"
    Then the price is 29.99

  Scenario: The currency of a price
    When I ask the price of "SKU-1001"
    Then the price is in EUR

  Scenario: The bike light price
    When I ask the price of "SKU-1002"
    Then the price is 9.99

  Scenario: A price in pounds
    When I ask the price of "SKU-1003"
    Then the price is in GBP
