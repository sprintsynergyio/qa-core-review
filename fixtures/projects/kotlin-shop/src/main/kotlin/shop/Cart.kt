package shop

class Cart {
    val items = mutableListOf<String>()
    fun add(name: String) = apply { items.add(name) }
}
