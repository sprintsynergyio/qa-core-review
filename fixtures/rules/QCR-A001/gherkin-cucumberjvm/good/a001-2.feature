Feature: Locked user
  Background:
    Given I am on the shop

  Scenario: A locked user sees why
    When I log in as "locked_out_user"
    Then I see the error "Epic sadface: Sorry, this user has been locked out."
