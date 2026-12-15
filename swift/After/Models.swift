// Models.swift
// Sample data shared by the "After" examples. Made-up content.
//
// UNTESTED: written without Xcode. See swift/README.md.

import Foundation

struct Message: Identifiable, Hashable {
    let id = UUID()
    var from: String
    var subject: String
    var preview: String
    var body: String
    var unread: Bool
}

struct Product: Identifiable, Hashable {
    let id = UUID()
    var name: String
    var price: String
    var symbol: String
}

enum Sample {
    static let messages: [Message] = [
        Message(from: "Maya Chen", subject: "Design review moved to Thursday",
                preview: "Quick heads-up: the review is now at 3 PM.",
                body: "The design review has moved to Thursday at 3 PM, in room 204.", unread: true),
        Message(from: "Campus Careers", subject: "Internship fair: register by Friday",
                preview: "More than 40 companies are joining this year.",
                body: "Registration for the internship fair closes on Friday.", unread: true),
        Message(from: "Omar Haddad", subject: "Notes from today's lab",
                preview: "Slides and the dataset are attached.",
                body: "Slides and the dataset are attached.", unread: false)
    ]

    static let products: [Product] = [
        Product(name: "Canvas tote", price: "AED 45", symbol: "bag"),
        Product(name: "Desk lamp", price: "AED 120", symbol: "lamp.desk"),
        Product(name: "Ceramic mug", price: "AED 35", symbol: "mug"),
        Product(name: "Notebook set", price: "AED 28", symbol: "book.closed"),
        Product(name: "Water bottle", price: "AED 60", symbol: "waterbottle"),
        Product(name: "Plant pot", price: "AED 40", symbol: "leaf"),
        Product(name: "Headphones", price: "AED 210", symbol: "headphones"),
        Product(name: "Wall clock", price: "AED 75", symbol: "clock")
    ]
}
