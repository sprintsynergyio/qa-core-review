Feature: Sign in
  Scenario: Standard user signs in
    Given I am on the shop
    When I log in as "performance_glitch_user"
    Then the badge shows 0

  Scenario: Locked user is rejected
    Given I am on the shop
    When I log in as "locked_out_user"
    Then I see the error "Epic sadface: Sorry, this user has been locked out."
