@api
Feature: Orders API

  Scenario: Creating an order returns its id
    When I post an order with 2 x "SKU-1001"
    Then the status is 201
    And the order has an id

  Scenario: Reading an order returns its quantity
    Given an order with 3 x "SKU-1002"
    When I get the order
    Then the status is 200
    And the order quantity is 3

  Scenario: A missing order gives 404
    When I get the order "missing-id"
    Then the status is 404

  Scenario: Deleting an order removes it
    Given an order with 1 x "SKU-1003"
    When I delete the order
    Then the order is gone

  Scenario: An order with no items is rejected
    When I post an order with 0 x "SKU-1001"
    Then the status is 400
    And the error names the field "quantity"

  Scenario Outline: Orders for each product
    When I post an order with <quantity> x "<sku>"
    Then the status is 201

    Examples:
      | sku      | quantity |
      | SKU-1001 | 1        |
      | SKU-1002 | 5        |
