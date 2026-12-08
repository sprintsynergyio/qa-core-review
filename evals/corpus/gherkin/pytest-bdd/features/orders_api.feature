Feature: Orders API

  Background:
    Given the API at "https://api.example.test"

  Scenario: Create an order
    When I create an order for 2 of "SKU-1001"
    Then the response status is 201
    And the order total is 59.98

  Scenario: Read an order
    Given an order exists
    When I fetch that order
    Then the response status is 200
    And the response has a "items" field

  Scenario: An unknown order is not found
    When I fetch the order "does-not-exist"
    Then the response status is 404

  Scenario: Cancel an order
    Given an order exists
    When I cancel that order
    Then the order is cancelled

  Scenario Outline: The quantity must be positive
    When I create an order for <quantity> of "SKU-1001"
    Then the response status is 400

    Examples:
      | quantity |
      | 0        |
      | -1       |

  Scenario: List the orders
    Given an order exists
    When I list the orders
    Then the response contains the orders
