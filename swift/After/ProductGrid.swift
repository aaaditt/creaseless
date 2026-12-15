// ProductGrid.swift
// "After" for the shopping feed: a grid that respects the fold.
//
// Apple HIG: "In a grid-style layout, prefer an even number of columns so
// content divides cleanly." Scrolling containers do NOT split their content
// around a division by default, so a grid can put a card across the fold when
// the device is partially open. This view reads the division reserved region
// and, when the fold runs vertically, gives each side its own half of the
// columns with the folding region left empty.
//
// Pattern taken from Apple's ReservedRegion documentation ("Split your content
// at a division"), adapted to a grid.
//
// UNTESTED: needs the iOS 27.1 SDK and Xcode 27.1.

import SwiftUI

struct ProductGrid: View {
    let products = Sample.products
    @Environment(\.horizontalSizeClass) private var widthClass

    var body: some View {
        GeometryReader { proxy in
            // Only active divisions are returned by default (fold active when partially open).
            let division = proxy.reservedRegions(kind: .division).first
            let columnsPerSide = widthClass == .regular ? 2 : 1

            ScrollView {
                if let frame = division?.frame, frame.height > frame.width {
                    // Vertical fold (folded like a book): two grids, one per side.
                    HStack(alignment: .top, spacing: 0) {
                        grid(columns: columnsPerSide, items: evenItems)
                            .frame(width: frame.minX)
                        Color.clear.frame(width: frame.width)
                        grid(columns: columnsPerSide, items: oddItems)
                            .frame(width: proxy.size.width - frame.maxX)
                    }
                } else {
                    // Flat, or a horizontal fold: one grid with an even column count.
                    // (For a horizontal fold, a row can still cross it while
                    // scrolling; see the README's open questions.)
                    grid(columns: columnsPerSide * 2, items: products)
                }
            }
        }
        .navigationTitle("Discover")
    }

    // Keep reading order left-to-right across both halves.
    private var evenItems: [Product] { products.enumerated().filter { ($0.offset / 2) % 2 == 0 }.map(\.element) }
    private var oddItems: [Product] { products.enumerated().filter { ($0.offset / 2) % 2 == 1 }.map(\.element) }

    private func grid(columns: Int, items: [Product]) -> some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 12), count: columns), spacing: 12) {
            ForEach(items) { ProductCell(product: $0) }
        }
        .padding()
    }
}

struct ProductCell: View {
    let product: Product

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Image(systemName: product.symbol)
                .font(.largeTitle)
                .frame(maxWidth: .infinity, minHeight: 120)
                .background(.quaternary, in: .rect(cornerRadius: 14))
            Text(product.name).font(.headline)
            Text(product.price).foregroundStyle(.secondary)
        }
        .accessibilityElement(children: .combine)
    }
}
