Feature: Orders
  Scenario: Posting an order
    When I post an order
    Then the order is created
