Feature: Orders API

  Scenario: Posting an order returns 201
    When I post an order for 2 of "SKU-1001"
    Then the status is 201

  Scenario: Reading an order returns its quantity
    Given an order for 3 of "SKU-1002" exists
    When I get the order
    Then the status is 200
    And the order quantity is 3

  Scenario: An unknown order gives 404
    When I get the order "missing"
    Then the status is 404

  Scenario: Cancelling an order
    Given an order for 1 of "SKU-1003" exists
    When I cancel the order
    Then the order is cancelled

  Scenario: The order has a tracking link
    Given an order for 1 of "SKU-1004" exists
    When I get the order
    Then the order has a tracking link

  Scenario Outline: A quantity of zero or less is refused
    When I post an order for <quantity> of "SKU-1001"
    Then the status is 400

    Examples:
      | quantity |
      | 0        |
      | -1       |
