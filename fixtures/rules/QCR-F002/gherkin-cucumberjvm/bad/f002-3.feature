Feature: A pending step
  Scenario: Checkout is confirmed # expect: QCR-F002
    Given I am on the shop
    When I log in as "error_user"
    Then the order is confirmed
