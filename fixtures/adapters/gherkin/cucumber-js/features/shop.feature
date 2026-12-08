# language: en
# qa-core-review-disable QCR-N001 -- the golden file keeps happy paths only
@shop
Feature: Shop
  The shop sells clothes.
  A second line of description.

  Background:
    Given I am on the shop

  @smoke @only
  Scenario: Standard user logs in
    When I log in as standard_user
    Then I see the "Products" page

  Example: Two items give a badge of two
    When I log in as standard_user
    And I add 2 items to the cart
    Then the badge shows 2
    But the total is not 0.5

  @Skip
  Scenario: Skipped by a tag
    When I log in as standard_user

  Scenario Outline: Items in the cart
    When I log in as <user>
    * I add <count> item to the cart
    Then the badge shows <count>

    Examples: Users
      | user          | count |
      | standard_user | 1     |
      | visual_user   | 1     |

    @ignore
    Scenarios: Not yet
      | user         | count |
      | problem_user | 1     |

  Scenario: Pending message
    Given I read the message WELCOME

  Scenario: Doc string and table
    When the API answers:
      """json
      { "items": 2 }
      """
    And I fill in the form:
      | first | Ada |
      | last  | Lovelace |
    And I wait for the page
    Then I see the "Checkout" page

  @wip
  Scenario: Work in progress
    When I do something nobody wrote

  Scenario: Unknown step
    When I log in as standard_user
    # qa-core-review-disable-next-line QCR-G001 -- written in the next sprint
    Then the coupon field is shown

  Rule: Menu
    Background:
      Given the menu is closed

    @focus
    Scenario: The menu lists its links
      When I open the menu
      Then the menu has 4 links

    @fixme
    Scenario Template: Basket alias
      When I open the basket
      And I press {enter} in the (search) box

      Examples:
        | nothing |

    @fail
    Scenario: Expected to fail
      When I open the cart
      Then the badge shows 0

    Scenario: Basket alias
      When I open the basket
      ```
      free text in a fence
      ```
