Feature: Orders with pytest-bdd

  Background:
    Given the API is up

  Scenario: An order is created
    When I order 2 of SKU-1
    Then the status is 201

  Scenario: Only the plain text matches
    When I list the orders now

  Scenario Outline: Quantities
    When I order <quantity> of SKU-2
    Then the order has <quantity> item

    Examples:
      | quantity |
      | 1        |
