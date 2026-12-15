import Foundation
import StoreKit

final class AppleIAPManager {
    static let shared = AppleIAPManager()

    private var updatesTask: Task<Void, Never>?
    private var pendingTransactions: [String: StoreKit.Transaction] = [:]
    private let lock = NSLock()

    private init() {
        startListeningForUpdates()
    }

    func startListeningForUpdates() {
        if updatesTask != nil { return }
        updatesTask = Task.detached(priority: .background) { [weak self] in
            for await result in StoreKit.Transaction.updates {
                guard let self = self else { continue }
                switch result {
                case .verified(let tx):
                    self.storePending(tx)
                case .unverified:
                    break
                }
            }
        }
    }

    private func storePending(_ tx: StoreKit.Transaction) {
        lock.lock()
        pendingTransactions[String(tx.id)] = tx
        lock.unlock()
    }

    private func popPending(_ transactionId: String) -> StoreKit.Transaction? {
        lock.lock()
        let tx = pendingTransactions.removeValue(forKey: transactionId)
        lock.unlock()
        return tx
    }

    func finishTransaction(transactionId: String) async {
        if let tx = popPending(transactionId) {
            await tx.finish()
            return
        }
        for await result in StoreKit.Transaction.unfinished {
            if case .verified(let tx) = result, String(tx.id) == transactionId {
                await tx.finish()
                return
            }
        }
    }

    func purchase(productId: String) async -> [String: Any] {
        do {
            let products = try await Product.products(for: [productId])
            guard let product = products.first else {
                return [
                    "ok": false,
                    "error": "App Store 暂未找到内购商品（\(productId)），请确认已在 App Store Connect 配置并生效"
                ]
            }

            let purchaseResult = try await product.purchase()
            switch purchaseResult {
            case .success(let verification):
                switch verification {
                case .verified(let tx):
                    storePending(tx)
                    return serializeTransaction(tx, jws: verification.jwsRepresentation)
                case .unverified(_, let error):
                    return [
                        "ok": false,
                        "error": "Apple 交易本地校验失败：\(error.localizedDescription)"
                    ]
                }
            case .userCancelled:
                return [
                    "ok": false,
                    "cancelled": true,
                    "error": "已取消购买"
                ]
            case .pending:
                return [
                    "ok": false,
                    "error": "交易正在等待审批，完成后权益将自动到账"
                ]
            @unknown default:
                return [
                    "ok": false,
                    "error": "未知的购买状态"
                ]
            }
        } catch {
            return [
                "ok": false,
                "error": "发起 Apple 内购失败：\(error.localizedDescription)"
            ]
        }
    }

    func restorePurchases() async -> [String: Any] {
        do {
            try await AppStore.sync()
        } catch {
            return [
                "ok": false,
                "error": "同步 Apple 购买记录失败：\(error.localizedDescription)"
            ]
        }

        var list: [[String: Any]] = []
        for await result in StoreKit.Transaction.currentEntitlements {
            if case .verified(let tx) = result {
                list.append(serializeTransaction(tx, jws: result.jwsRepresentation))
            }
        }
        return [
            "ok": true,
            "transactions": list
        ]
    }

    private func serializeTransaction(_ tx: StoreKit.Transaction, jws: String) -> [String: Any] {
        var envStr = "Production"
        if #available(iOS 16.0, *) {
            envStr = tx.environment.rawValue
        }
        return [
            "ok": true,
            "productId": tx.productID,
            "transactionId": String(tx.id),
            "originalTransactionId": String(tx.originalID),
            "jwsRepresentation": jws,
            "environment": envStr
        ]
    }
}
