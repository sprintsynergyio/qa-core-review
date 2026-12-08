Feature: Errors are checked
  Scenario: Empty user name
    Given I am on the shop
    When I log in as ""
    Then I see the error "Epic sadface: Username is required"

  Scenario: Wrong password
    Given I am on the shop
    When I log in as "nobody"
    Then I see the error "Epic sadface: Username and password do not match any user in this service"
