# frozen_string_literal: true

module Shop
  class Cart
    attr_reader :items

    def initialize
      @items = []
    end

    def add(sku)
      @items << sku
      self
    end
  end
end
