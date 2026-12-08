Feature: Signing in

  Background:
    Given I open the store

  Scenario: A standard user signs in
    When I sign in as standard_user
    Then the inventory is shown

  Scenario: A locked user cannot sign in
    When I sign in as locked_out_user
    Then the sign in fails with "this user has been locked out"

  Scenario: A wrong password is rejected
    When I sign in as standard_user with the password "not-the-password"
    Then the sign in fails with "do not match any user"

  Scenario: The error message can be closed
    When I sign in as locked_out_user
    Then the error can be dismissed

  Scenario: Signing in survives a reload
    When I sign in as standard_user
    And I reload the page
    Then the inventory is shown

  @focus
  Scenario: The visual user signs in
    When I sign in as visual_user
    Then the inventory is shown

  Scenario: Opening the inventory without signing in
    When I go straight to "/inventory.html"
    Then I am signed out
