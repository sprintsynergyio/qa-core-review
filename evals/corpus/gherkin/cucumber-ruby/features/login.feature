@login
Feature: Signing in

  Background:
    Given I am on the login page

  Scenario: The standard user signs in
    When I sign in as "standard_user"
    Then I see the products

  Scenario: A locked user is refused
    When I sign in as "locked_out_user"
    Then I see the error "Epic sadface: Sorry, this user has been locked out."
    And I am still on the login page

  Scenario Outline: Wrong passwords are refused
    When I sign in as "<user>" with the password "<password>"
    Then I see the error "Epic sadface: Username and password do not match any user in this service"

    Examples:
      | user          | password |
      | standard_user | nope     |
      | visual_user   | 1234     |

  Scenario: The login button is there
    Then the login button is visible

  @wip
  Scenario: Signing in with the keyboard
    When I press enter after typing "standard_user"
    Then I see the products

  Scenario: The problem user signs in
    When I sign in as "problem_user"
    Then I should see the products
