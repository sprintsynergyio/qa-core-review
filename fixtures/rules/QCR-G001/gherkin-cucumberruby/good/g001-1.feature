Feature: Every step defined
  Scenario: Error for a locked user
    Given I am on the shop
    When I log in as "locked_out_user"
    Then I see the error "Epic sadface: Sorry, this user has been locked out."
