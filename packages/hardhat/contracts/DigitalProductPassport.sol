// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @notice Public registry of product passports issued by one authorized manufacturer.
contract DigitalProductPassport {
    struct Item {
        string name;
        address manufacturer;
        address currentOwner;
        uint256 transferCount;
        bool exists;
    }

    address private immutable authorizedManufacturer;
    mapping(bytes32 => Item) private itemsById;

    /// @dev Issuance records address(0) as previousOwner and sets transferCount to zero.
    event OwnershipTransferred(
        bytes32 indexed itemId,
        address indexed previousOwner,
        address indexed newOwner,
        uint256 transferCount
    );

    constructor(address manufacturerAddress) {
        require(manufacturerAddress != address(0), "Invalid manufacturer");
        authorizedManufacturer = manufacturerAddress;
    }

    /// @notice Returns an empty record with exists=false for an unregistered serial.
    function getItem(string calldata serial) external view returns (Item memory) {
        return itemsById[_itemId(serial)];
    }

    function getManufacturer() external view returns (address) {
        return authorizedManufacturer;
    }

    /// @notice Issues a passport with the manufacturer as its first owner.
    function mintItem(string calldata serial, string calldata name) external {
        require(msg.sender == authorizedManufacturer, "Only manufacturer can mint");
        bytes32 itemId = _itemId(serial);
        require(!itemsById[itemId].exists, "Item already exists");

        uint256 nameLength = bytes(name).length;
        require(nameLength > 0 && nameLength <= 96, "Invalid item name");

        itemsById[itemId] = Item({
            name: name,
            manufacturer: msg.sender,
            currentOwner: msg.sender,
            transferCount: 0,
            exists: true
        });
        emit OwnershipTransferred(itemId, address(0), msg.sender, 0);
    }

    /// @notice Updates the passport owner and records the change in the event log.
    function transferOwnership(string calldata serial, address newOwner) external {
        bytes32 itemId = _itemId(serial);
        Item storage item = itemsById[itemId];
        require(item.exists, "Item not found");
        require(msg.sender == item.currentOwner, "Only current owner can transfer");
        require(newOwner != address(0) && newOwner != msg.sender, "Invalid new owner");

        item.currentOwner = newOwner;
        item.transferCount += 1;
        emit OwnershipTransferred(itemId, msg.sender, newOwner, item.transferCount);
    }

    /// @dev A canonical serial contains 3–32 ASCII characters and starts with a letter or digit.
    function _itemId(string calldata serial) private pure returns (bytes32) {
        bytes calldata serialBytes = bytes(serial);
        require(serialBytes.length >= 3 && serialBytes.length <= 32, "Invalid serial");

        for (uint256 index = 0; index < serialBytes.length; index++) {
            bytes1 character = serialBytes[index];
            bool isLetter = character >= bytes1("A") && character <= bytes1("Z");
            bool isDigit = character >= bytes1("0") && character <= bytes1("9");
            bool isSeparator = index > 0 && character == bytes1("-");
            require(isLetter || isDigit || isSeparator, "Invalid serial");
        }

        return keccak256(serialBytes);
    }
}
