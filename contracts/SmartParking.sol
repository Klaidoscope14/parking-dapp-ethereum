// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract SmartParking {

    uint public slotCount;
    uint public bookingCount;

    uint public penaltyPercent = 20; // 20% late penalty

    // Reentrancy Guard mechanism
    bool private locked;
    modifier noReentrant() {
        require(!locked, "No re-entrancy");
        locked = true;
        _;
        locked = false;
    }

    struct ParkingSlot {
        uint id;
        address owner;
        string location;
        uint pricePerHour;
        bool isAvailable;
    }

    struct Booking {
        uint id;
        uint slotId;
        address user;
        uint startTime;
        uint endTime;
        uint amountPaid;
        bool active;
    }

    mapping(uint => ParkingSlot) public slots;
    mapping(uint => Booking) public bookings;
    mapping(address => uint) public ownerBalances;

    // Custom Events for the Frontend
    event SlotRegistered(uint indexed slotId, address indexed owner, string location, uint pricePerHour);
    event BookingCreated(uint indexed bookingId, uint indexed slotId, address indexed user, uint startTime, uint endTime, uint amountPaid);
    event BookingCancelled(uint indexed bookingId, uint indexed slotId, address indexed user, uint refundAmount);
    event SlotReleased(uint indexed bookingId, uint indexed slotId, address indexed user, uint penaltyAmount);
    event FundsWithdrawn(address indexed owner, uint amount);

    // ================= REGISTER =================
    function registerSlot(string memory _location, uint _price) public {
        require(_price > 0, "Price must be > 0");
        slotCount++;

        slots[slotCount] = ParkingSlot(
            slotCount,
            msg.sender,
            _location,
            _price,
            true
        );

        emit SlotRegistered(slotCount, msg.sender, _location, _price);
    }

    // ================= BOOK =================
    function bookSlot(uint _slotId, uint _hours) public payable noReentrant {
        require(_slotId > 0 && _slotId <= slotCount, "Invalid slot ID");
        require(_hours > 0, "Hours must be > 0");
        
        ParkingSlot storage slot = slots[_slotId];
        require(slot.isAvailable, "Not available");

        uint cost = slot.pricePerHour * _hours;
        require(msg.value >= cost, "Insufficient ETH");

        slot.isAvailable = false;
        bookingCount++;

        uint startTime = block.timestamp;
        uint endTime = startTime + (_hours * 1 hours);

        bookings[bookingCount] = Booking(
            bookingCount,
            _slotId,
            msg.sender,
            startTime,
            endTime,
            msg.value,
            true
        );

        emit BookingCreated(bookingCount, _slotId, msg.sender, startTime, endTime, msg.value);
    }

    // ================= CANCEL (WITH REFUND) =================
    function cancelBooking(uint _bookingId) public noReentrant {
        require(_bookingId > 0 && _bookingId <= bookingCount, "Invalid booking ID");
        Booking storage b = bookings[_bookingId];
        ParkingSlot storage slot = slots[b.slotId];

        require(b.user == msg.sender, "Not yours");
        require(b.active, "Inactive");
        require(block.timestamp < b.endTime, "Booking already ended"); // Cannot cancel after time has ended

        b.active = false;
        slot.isAvailable = true;

        uint refund = (b.amountPaid * 70) / 100;
        uint ownerShare = b.amountPaid - refund;

        ownerBalances[slot.owner] += ownerShare;
        
        payable(msg.sender).transfer(refund);

        emit BookingCancelled(_bookingId, b.slotId, msg.sender, refund);
    }

    // ================= RELEASE + PENALTY =================
    function releaseSlot(uint _bookingId) public noReentrant {
        require(_bookingId > 0 && _bookingId <= bookingCount, "Invalid booking ID");
        Booking storage b = bookings[_bookingId];
        ParkingSlot storage slot = slots[b.slotId];

        require(b.active, "Already released or cancelled");
        require(b.user == msg.sender || slot.owner == msg.sender, "Not authorized to release");

        uint penalty = 0;
        if (block.timestamp > b.endTime) {
            penalty = (b.amountPaid * penaltyPercent) / 100;
            ownerBalances[slot.owner] += (b.amountPaid + penalty);
        } else {
            ownerBalances[slot.owner] += b.amountPaid;
        }

        b.active = false;
        slot.isAvailable = true;

        emit SlotReleased(_bookingId, b.slotId, b.user, penalty);
    }

    // ================= WITHDRAW =================
    function withdraw() public noReentrant {
        uint bal = ownerBalances[msg.sender];
        require(bal > 0, "No funds");

        ownerBalances[msg.sender] = 0;
        payable(msg.sender).transfer(bal);

        emit FundsWithdrawn(msg.sender, bal);
    }

    // ================= VIEW =================
    function getAllSlots() public view returns (ParkingSlot[] memory) {
        ParkingSlot[] memory all = new ParkingSlot[](slotCount);
        for (uint i = 1; i <= slotCount; i++) {
            all[i - 1] = slots[i];
        }
        return all;
    }

    function getUserBookings(address _user) public view returns (Booking[] memory) {
        uint count = 0;
        for (uint i = 1; i <= bookingCount; i++) {
            if (bookings[i].user == _user) {
                count++;
            }
        }

        Booking[] memory userActiveBookings = new Booking[](count);
        uint index = 0;
        for (uint i = 1; i <= bookingCount; i++) {
            if (bookings[i].user == _user) {
                userActiveBookings[index] = bookings[i];
                index++;
            }
        }

        return userActiveBookings;
    }
}